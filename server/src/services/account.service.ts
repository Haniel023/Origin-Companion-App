import { createHash } from "node:crypto";

import type {
    AccountState,
    ImportResult,
    NormalizedProfile,
    ProfileSourceKind,
    ProfileView,
    SnapshotSummary,
    SyncErrorCode,
    SyncPreferences,
    SyncResult,
    SyncTrigger,
} from "@origin-companion/shared";
import { z } from "zod";

import { enrichProfile } from "../engines/game-data/enrich-profile.js";
import { NORMALIZER_VERSION, normalizeProfile } from "../engines/profile/normalize-profile.js";
import { maskAccountId, readAccountId } from "../integrations/warframe-profile/account-id.js";
import {
    parseProfileDocument,
    ProfileDocumentError,
    rawProfileSchema,
    type RawProfile,
} from "../integrations/warframe-profile/profile-document.js";
import { ProfileSourceError, type ProfileSource } from "../integrations/warframe-profile/profile-source.js";
import type { GuardDecision, RequestGuard } from "../integrations/warframe-profile/request-guard.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import type { MetadataLookup } from "./game-data.service.js";
import type {
    NewSnapshot,
    PlayerProfile,
    ProfileRepository,
    SnapshotMeta,
} from "../repositories/profile.repository.js";
import {
    badGateway,
    badRequest,
    conflict,
    gatewayTimeout,
    notFound,
    serviceUnavailable,
    tooManyRequests,
} from "../utils/http-error.js";

/** Data older than this is shown as stale. */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

export const COOLDOWN_LIMITS = { min: 60, max: 1440 } as const;

export const DEFAULT_SYNC_PREFERENCES: SyncPreferences = {
    syncOnLaunch: true,
    cooldownMinutes: 120,
};

export const syncPreferencesSchema = z.object({
    syncOnLaunch: z.boolean(),
    cooldownMinutes: z.number().int().min(COOLDOWN_LIMITS.min).max(COOLDOWN_LIMITS.max),
});

export const SYNC_PREFERENCES_KEY = "sync.preferences";

export interface AccountServiceDeps {
    profiles: ProfileRepository;
    settings: AppSettingRepository;
    /** Live profile source; null when live lookups are disabled. */
    source: ProfileSource | null;
    guard: RequestGuard;
    /** Game metadata for official item names; optional so the account works without it. */
    metadata?: { lookup(uniqueNames: string[]): Promise<MetadataLookup> };
    now?: () => Date;
}

export interface AccountService {
    getState(): Promise<AccountState>;
    connect(accountId: string): Promise<AccountState>;
    importDocument(document: string): Promise<ImportResult>;
    sync(trigger: SyncTrigger): Promise<SyncResult>;
    disconnect(): Promise<void>;
    getProfileView(): Promise<ProfileView>;
    listSnapshots(): Promise<SnapshotSummary[]>;
    getPreferences(): Promise<SyncPreferences>;
    updatePreferences(changes: Partial<SyncPreferences>): Promise<SyncPreferences>;
}

const FAILURE_MESSAGES: Record<SyncErrorCode, string> = {
    not_found: "Warframe's profile service no longer finds a public profile for this account.",
    throttled: "Warframe's profile service is limiting requests, so live sync is paused for a few hours.",
    timeout: "Warframe's profile service did not respond in time.",
    unavailable: "Warframe's profile service is unavailable right now.",
    invalid_response: "Warframe's profile service returned data that could not be read.",
    too_large: "Warframe's profile service returned an unexpectedly large response.",
    disabled: "Live sync is disabled on this server.",
};

function hashRaw(raw: RawProfile): string {
    return createHash("sha256").update(JSON.stringify(raw)).digest("hex");
}

function secondsUntil(date: Date, now: Date): number {
    return Math.max(1, Math.ceil((date.getTime() - now.getTime()) / 1000));
}

function toSummary(meta: SnapshotMeta): SnapshotSummary {
    return {
        id: meta.id,
        source: meta.source === "import" ? "import" : "live",
        capturedAt: meta.capturedAt.toISOString(),
        lastConfirmedAt: meta.lastConfirmedAt.toISOString(),
        displayName: meta.displayName,
        masteryRank: meta.masteryRank,
    };
}

function guardMessage(decision: Extract<GuardDecision, { allowed: false }>): string {
    return decision.reason === "paused"
        ? "Live lookups are paused because Warframe's profile service asked to slow down."
        : "Too many profile requests recently; live lookups are limited to protect your network from being blocked.";
}

function connectFailure(error: ProfileSourceError) {
    const fallback = "You can import a profile file instead.";

    switch (error.code) {
        case "not_found":
            return notFound(
                "No public profile was found for that account ID. Check the ID carefully before trying again: " +
                    "repeated lookups with wrong IDs can get your network temporarily blocked from logging in to Warframe."
            );
        case "throttled":
            return serviceUnavailable(`${FAILURE_MESSAGES.throttled} ${fallback}`);
        case "timeout":
            return gatewayTimeout(`${FAILURE_MESSAGES.timeout} ${fallback}`);
        default:
            return badGateway(`${FAILURE_MESSAGES[error.code]} ${fallback}`);
    }
}

export function createAccountService(deps: AccountServiceDeps): AccountService {
    const { profiles, settings, source, guard } = deps;
    const now = deps.now ?? (() => new Date());

    // Mutations run one at a time; concurrent syncs share one request.
    let queue: Promise<unknown> = Promise.resolve();
    let inflightSync: Promise<SyncResult> | null = null;

    function exclusive<T>(task: () => Promise<T>): Promise<T> {
        const run = queue.then(task, task);
        queue = run.catch(() => undefined);
        return run;
    }

    async function getPreferences(): Promise<SyncPreferences> {
        return (await settings.get(SYNC_PREFERENCES_KEY, syncPreferencesSchema)) ?? DEFAULT_SYNC_PREFERENCES;
    }

    function liveSyncAvailable(profile: PlayerProfile): profile is PlayerProfile & { accountId: string } {
        return source !== null && profile.connectedVia === "live" && profile.accountId !== null;
    }

    function cooldownEnd(profile: PlayerProfile, preferences: SyncPreferences): Date | null {
        return profile.lastSyncAttemptAt
            ? new Date(profile.lastSyncAttemptAt.getTime() + preferences.cooldownMinutes * 60_000)
            : null;
    }

    function isStale(profile: PlayerProfile, at: Date): boolean {
        if (profile.syncStatus === "failed" || profile.syncStatus === "throttled") {
            return true;
        }
        return !profile.lastSuccessfulSyncAt || at.getTime() - profile.lastSuccessfulSyncAt.getTime() > STALE_AFTER_MS;
    }

    function buildSnapshot(raw: RawProfile, kind: ProfileSourceKind, capturedAt: Date) {
        const normalized = normalizeProfile(raw);
        const snapshot: NewSnapshot = {
            source: kind,
            capturedAt,
            contentHash: hashRaw(raw),
            raw: JSON.stringify(raw),
            normalized: JSON.stringify(normalized),
            normalizerVersion: NORMALIZER_VERSION,
            displayName: normalized.displayName,
            masteryRank: normalized.masteryRank,
        };
        return { normalized, snapshot };
    }

    /** Adds a snapshot, or confirms the latest one when the content is identical. */
    async function storeSnapshot(
        profile: PlayerProfile,
        raw: RawProfile,
        kind: ProfileSourceKind,
        at: Date
    ): Promise<{ changed: boolean; normalized: NormalizedProfile | null }> {
        const latest = await profiles.latestSnapshotMeta(profile.id);

        if (latest && latest.contentHash === hashRaw(raw)) {
            await profiles.confirmSnapshot(latest.id, at);
            return { changed: false, normalized: null };
        }

        const { normalized, snapshot } = buildSnapshot(raw, kind, at);
        await profiles.addSnapshot(profile.id, snapshot);
        return { changed: true, normalized };
    }

    async function getState(): Promise<AccountState> {
        const [profile, preferences] = await Promise.all([profiles.getActive(), getPreferences()]);
        const at = now();

        if (!profile) {
            return {
                connected: false,
                account: null,
                sync: {
                    status: "never",
                    errorCode: null,
                    lastAttemptAt: null,
                    lastSuccessAt: null,
                    nextAllowedAt: null,
                    liveSyncAvailable: false,
                    stale: false,
                    latestSnapshot: null,
                },
                preferences,
            };
        }

        const latest = await profiles.latestSnapshotMeta(profile.id);
        const live = liveSyncAvailable(profile);

        let nextAllowedAt: Date | null = null;
        if (live) {
            const candidates = [cooldownEnd(profile, preferences), await guard.nextAllowedAt()].filter(
                (value): value is Date => value !== null && value.getTime() > at.getTime()
            );
            nextAllowedAt = candidates.length > 0 ? new Date(Math.max(...candidates.map((d) => d.getTime()))) : null;
        }

        return {
            connected: true,
            account: {
                accountIdMasked: profile.accountId ? maskAccountId(profile.accountId) : null,
                displayName: profile.displayName,
                masteryRank: latest?.masteryRank ?? null,
                connectedVia: profile.connectedVia === "import" ? "import" : "live",
                connectedAt: profile.createdAt.toISOString(),
            },
            sync: {
                status: (["never", "ok", "failed", "throttled"] as const).find((s) => s === profile.syncStatus) ?? "never",
                errorCode: (profile.syncErrorCode as SyncErrorCode | null) ?? null,
                lastAttemptAt: profile.lastSyncAttemptAt?.toISOString() ?? null,
                lastSuccessAt: profile.lastSuccessfulSyncAt?.toISOString() ?? null,
                nextAllowedAt: nextAllowedAt?.toISOString() ?? null,
                liveSyncAvailable: live,
                stale: isStale(profile, at),
                latestSnapshot: latest ? toSummary(latest) : null,
            },
            preferences,
        };
    }

    async function runSync(trigger: SyncTrigger): Promise<SyncResult> {
        const profile = await profiles.getActive();
        if (!profile) {
            throw notFound("No account is connected.");
        }

        const result = async (outcome: SyncResult["outcome"], message: string): Promise<SyncResult> => ({
            outcome,
            message,
            state: await getState(),
        });

        if (source === null || !liveSyncAvailable(profile)) {
            return result(
                "unavailable",
                source === null
                    ? "Live sync is disabled on this server. Import a newer profile file to update your data."
                    : "This account was connected with a profile file. Import a newer file to update your data."
            );
        }

        const preferences = await getPreferences();
        const startedAt = now();
        const end = cooldownEnd(profile, preferences);

        if (end && end.getTime() > startedAt.getTime()) {
            return result(
                "cooldown",
                trigger === "launch"
                    ? "Synced recently; your data is up to date within the cooldown."
                    : `The last sync was less than ${preferences.cooldownMinutes} minutes ago. Try again later.`
            );
        }

        const decision = await guard.acquire();
        if (!decision.allowed) {
            return result("cooldown", guardMessage(decision));
        }

        // Recorded before the request, so failed requests also count toward the cooldown.
        await profiles.updateBookkeeping(profile.id, { lastSyncAttemptAt: startedAt });

        try {
            const raw = await source.fetchProfile(profile.accountId);
            const fetchedAccountId = readAccountId(raw.Results[0]?.["AccountId"]);

            if (fetchedAccountId !== null && fetchedAccountId !== profile.accountId) {
                throw new ProfileSourceError("invalid_response", "The profile service returned a different account.");
            }

            const finishedAt = now();
            const stored = await storeSnapshot(profile, raw, "live", finishedAt);

            await profiles.updateBookkeeping(profile.id, {
                syncStatus: "ok",
                syncErrorCode: null,
                lastSuccessfulSyncAt: finishedAt,
                ...(stored.normalized ? { displayName: stored.normalized.displayName } : {}),
            });

            return result(
                stored.changed ? "synced" : "unchanged",
                stored.changed ? "Profile synchronized." : "Profile synchronized; nothing changed since the last sync."
            );
        } catch (error) {
            if (!(error instanceof ProfileSourceError)) {
                throw error;
            }

            if (error.code === "throttled") {
                await guard.pause();
            }

            await profiles.updateBookkeeping(profile.id, {
                syncStatus: error.code === "throttled" ? "throttled" : "failed",
                syncErrorCode: error.code,
            });

            return result("failed", `${FAILURE_MESSAGES[error.code]} Your last synchronized data is kept.`);
        }
    }

    return {
        getState,
        getPreferences,

        connect(accountId) {
            return exclusive(async () => {
                const existing = await profiles.getActive();
                if (existing) {
                    throw conflict(
                        existing.accountId === accountId
                            ? "This account is already connected. Use sync to refresh it."
                            : "Another account is connected. Disconnect it first."
                    );
                }

                if (source === null) {
                    throw serviceUnavailable(
                        "Live account lookup is disabled on this server. Import a profile file instead."
                    );
                }

                const decision = await guard.acquire();
                if (!decision.allowed) {
                    throw tooManyRequests(guardMessage(decision), secondsUntil(decision.retryAt, now()));
                }

                let raw: RawProfile;
                try {
                    raw = await source.fetchProfile(accountId);
                } catch (error) {
                    if (error instanceof ProfileSourceError) {
                        if (error.code === "throttled") {
                            await guard.pause();
                        }
                        throw connectFailure(error);
                    }
                    throw error;
                }

                const fetchedAccountId = readAccountId(raw.Results[0]?.["AccountId"]);
                if (fetchedAccountId !== null && fetchedAccountId !== accountId) {
                    throw badGateway("Warframe's profile service returned a different account. Nothing was saved.");
                }

                const at = now();
                const { normalized, snapshot } = buildSnapshot(raw, "live", at);
                await profiles.create(
                    { accountId, connectedVia: "live", displayName: normalized.displayName, syncedAt: at },
                    snapshot
                );

                return getState();
            });
        },

        importDocument(document) {
            return exclusive(async () => {
                let raw: RawProfile;
                try {
                    raw = parseProfileDocument(document);
                } catch (error) {
                    if (error instanceof ProfileDocumentError) {
                        throw badRequest(error.message);
                    }
                    throw error;
                }

                const fileAccountId = readAccountId(raw.Results[0]?.["AccountId"]);
                const existing = await profiles.getActive();
                const at = now();

                if (!existing) {
                    const { normalized, snapshot } = buildSnapshot(raw, "import", at);
                    await profiles.create(
                        {
                            accountId: fileAccountId,
                            connectedVia: "import",
                            displayName: normalized.displayName,
                            syncedAt: at,
                        },
                        snapshot
                    );
                    return { outcome: "created", message: "Profile imported.", state: await getState() };
                }

                if (existing.accountId !== null && fileAccountId !== existing.accountId) {
                    throw conflict(
                        fileAccountId === null
                            ? "This file has no account ID, so it cannot be matched to the connected account."
                            : "This file belongs to a different account. Disconnect the current account first."
                    );
                }

                const stored = await storeSnapshot(existing, raw, "import", at);

                await profiles.updateBookkeeping(existing.id, {
                    syncStatus: "ok",
                    syncErrorCode: null,
                    lastSuccessfulSyncAt: at,
                    ...(existing.accountId === null && fileAccountId !== null ? { accountId: fileAccountId } : {}),
                    ...(stored.normalized ? { displayName: stored.normalized.displayName } : {}),
                });

                return stored.changed
                    ? { outcome: "added", message: "Profile updated from the file.", state: await getState() }
                    : {
                          outcome: "unchanged",
                          message: "This file matches the latest stored profile; nothing changed.",
                          state: await getState(),
                      };
            });
        },

        sync(trigger) {
            inflightSync ??= exclusive(() => runSync(trigger)).finally(() => {
                inflightSync = null;
            });
            return inflightSync;
        },

        disconnect() {
            return exclusive(async () => {
                const profile = await profiles.getActive();
                if (!profile) {
                    throw notFound("No account is connected.");
                }
                await profiles.delete(profile.id);
            });
        },

        async getProfileView() {
            const profile = await profiles.getActive();
            const snapshot = profile ? await profiles.latestSnapshot(profile.id) : null;

            if (!profile || !snapshot) {
                throw notFound("No account is connected.");
            }

            let normalized: NormalizedProfile | null = null;

            if (snapshot.normalizerVersion === NORMALIZER_VERSION) {
                try {
                    normalized = JSON.parse(snapshot.normalized) as NormalizedProfile;
                } catch {
                    normalized = null;
                }
            }

            if (!normalized) {
                // Produced by an older normalizer (or unreadable): rebuild from the raw data.
                normalized = normalizeProfile(rawProfileSchema.parse(JSON.parse(snapshot.raw)));
                await profiles.replaceNormalized(snapshot.id, JSON.stringify(normalized), NORMALIZER_VERSION);
            }

            const totalItems = normalized.masteryXp.itemCount;
            let metadata: ProfileView["metadata"] = { available: false, matchedItems: 0, totalItems, fetchedAt: null };

            if (deps.metadata) {
                const lookup = await deps.metadata.lookup(normalized.masteryXp.items.map((item) => item.itemType));
                if (lookup.fetchedAt !== null) {
                    const enriched = enrichProfile(normalized, lookup.metadata, lookup.syndicates);
                    normalized = enriched.profile;
                    metadata = { available: true, matchedItems: enriched.matched, totalItems, fetchedAt: lookup.fetchedAt };
                }
            }

            return { profile: normalized, snapshot: toSummary(snapshot), stale: isStale(profile, now()), metadata };
        },

        async listSnapshots() {
            const profile = await profiles.getActive();
            if (!profile) {
                throw notFound("No account is connected.");
            }
            return (await profiles.listSnapshotMeta(profile.id)).map(toSummary);
        },

        async updatePreferences(changes) {
            const next = syncPreferencesSchema.parse({ ...(await getPreferences()), ...changes });
            await settings.set(SYNC_PREFERENCES_KEY, next);
            return next;
        },
    };
}
