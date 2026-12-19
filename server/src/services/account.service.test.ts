import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "../config/database.js";
import { NORMALIZER_VERSION } from "../engines/profile/normalize-profile.js";
import { parseProfileDocument, type RawProfile } from "../integrations/warframe-profile/profile-document.js";
import { ProfileSourceError, type ProfileSource } from "../integrations/warframe-profile/profile-source.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createProfileRepository, SNAPSHOT_RETENTION } from "../repositories/profile.repository.js";
import {
    OTHER_ACCOUNT_ID,
    SAMPLE_ACCOUNT_ID,
    sampleProfileJson,
    type SampleProfileOptions,
} from "../test/fixtures/profile.js";
import { HttpError } from "../utils/http-error.js";
import { createAccountService } from "./account.service.js";

const settings = createAppSettingRepository(db);
const profiles = createProfileRepository(db);

let clock: Date;
const advanceMinutes = (minutes: number) => {
    clock = new Date(clock.getTime() + minutes * 60_000);
};

const sample = (options?: SampleProfileOptions): RawProfile => parseProfileDocument(sampleProfileJson(options));

function setup(source: ProfileSource | null = { fetchProfile: vi.fn(async () => sample()) }) {
    const now = () => clock;
    const service = createAccountService({
        profiles,
        settings,
        source,
        guard: createRequestGuard(settings, now),
        now,
    });
    return { service, source };
}

function sourceReturning(...results: Array<RawProfile | ProfileSourceError>) {
    const queue = [...results];
    return {
        fetchProfile: vi.fn(async () => {
            const next = queue.shift() ?? sample();
            if (next instanceof Error) throw next;
            return next;
        }),
    };
}

async function httpError(promise: Promise<unknown>): Promise<HttpError> {
    const error = await promise.then(
        () => null,
        (caught: unknown) => caught
    );
    expect(error).toBeInstanceOf(HttpError);
    return error as HttpError;
}

beforeEach(async () => {
    clock = new Date("2026-12-19T10:00:00.000Z");
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("account state", () => {
    it("reports no account and default preferences before connecting", async () => {
        const { service } = setup();

        expect(await service.getState()).toMatchObject({
            connected: false,
            account: null,
            sync: { status: "never", liveSyncAvailable: false, latestSnapshot: null },
            preferences: { syncOnLaunch: true, cooldownMinutes: 120 },
        });
    });
});

describe("connect", () => {
    it("fetches the profile, stores a snapshot and masks the account ID", async () => {
        const { service, source } = setup();

        const state = await service.connect(SAMPLE_ACCOUNT_ID);

        expect(source?.fetchProfile).toHaveBeenCalledWith(SAMPLE_ACCOUNT_ID);
        expect(state).toMatchObject({
            connected: true,
            account: {
                accountIdMasked: "0123…4567",
                displayName: "SampleTenno",
                masteryRank: 12,
                connectedVia: "live",
            },
            sync: { status: "ok", liveSyncAvailable: true, stale: false },
        });
        expect(JSON.stringify(state)).not.toContain(SAMPLE_ACCOUNT_ID);
        expect(await db.profileSnapshot.count()).toBe(1);
    });

    it("saves nothing when the lookup fails, and explains not-found IDs", async () => {
        const { service } = setup(
            sourceReturning(new ProfileSourceError("not_found", "No public profile was found."))
        );

        const error = await httpError(service.connect(SAMPLE_ACCOUNT_ID));

        expect(error.status).toBe(404);
        expect(error.message).toMatch(/blocked from logging in/);
        expect(await db.playerProfile.count()).toBe(0);
    });

    it("pauses live lookups after throttling", async () => {
        const { service } = setup(sourceReturning(new ProfileSourceError("throttled", "Limited.")));

        expect((await httpError(service.connect(SAMPLE_ACCOUNT_ID))).status).toBe(503);

        advanceMinutes(10);
        const retry = await httpError(service.connect(SAMPLE_ACCOUNT_ID));
        expect(retry.status).toBe(429);
        expect(retry.retryAfterSeconds).toBeGreaterThan(5 * 3600);
    });

    it("refuses a second account and rejects a mismatched response", async () => {
        const { service } = setup();
        await service.connect(SAMPLE_ACCOUNT_ID);

        expect((await httpError(service.connect(OTHER_ACCOUNT_ID))).status).toBe(409);

        await service.disconnect();
        advanceMinutes(5);
        const mismatched = setup(sourceReturning(sample({ accountId: OTHER_ACCOUNT_ID })));
        expect((await httpError(mismatched.service.connect(SAMPLE_ACCOUNT_ID))).status).toBe(502);
        expect(await db.playerProfile.count()).toBe(0);
    });

    it("is unavailable when live lookups are disabled", async () => {
        const { service } = setup(null);

        expect((await httpError(service.connect(SAMPLE_ACCOUNT_ID))).status).toBe(503);
    });
});

describe("sync", () => {
    it("respects the cooldown without contacting the service", async () => {
        const { service, source } = setup();
        await service.connect(SAMPLE_ACCOUNT_ID);

        advanceMinutes(30);
        const result = await service.sync("manual");

        expect(result.outcome).toBe("cooldown");
        expect(result.state.sync.nextAllowedAt).toBe("2026-12-19T12:00:00.000Z");
        expect(source?.fetchProfile).toHaveBeenCalledTimes(1);
    });

    it("stores a new snapshot when the profile changed, and confirms identical content", async () => {
        const source = sourceReturning(sample(), sample({ masteryRank: 13 }), sample({ masteryRank: 13 }));
        const { service } = setup(source);
        await service.connect(SAMPLE_ACCOUNT_ID);

        advanceMinutes(121);
        expect((await service.sync("manual")).outcome).toBe("synced");

        advanceMinutes(121);
        const unchanged = await service.sync("launch");
        expect(unchanged.outcome).toBe("unchanged");
        expect(unchanged.state.account?.masteryRank).toBe(13);
        expect(unchanged.state.sync.latestSnapshot?.lastConfirmedAt).toBe(clock.toISOString());
        expect(await db.profileSnapshot.count()).toBe(2);
    });

    it("keeps the last good snapshot and marks data stale when sync fails", async () => {
        const source = sourceReturning(sample(), new ProfileSourceError("unavailable", "Down.", true));
        const { service } = setup(source);
        await service.connect(SAMPLE_ACCOUNT_ID);

        advanceMinutes(121);
        const result = await service.sync("manual");

        expect(result.outcome).toBe("failed");
        expect(result.message).toMatch(/last synchronized data is kept/);
        expect(result.state.sync).toMatchObject({ status: "failed", errorCode: "unavailable", stale: true });
        expect(result.state.sync.lastAttemptAt).toBe(clock.toISOString());
        expect((await service.getProfileView()).profile.displayName).toBe("SampleTenno");

        // The failed attempt counts toward the cooldown.
        advanceMinutes(10);
        expect((await service.sync("manual")).outcome).toBe("cooldown");
    });

    it("shares one request between concurrent syncs", async () => {
        let release: (profile: RawProfile) => void = () => {};
        const source: ProfileSource = {
            fetchProfile: vi
                .fn<ProfileSource["fetchProfile"]>()
                .mockResolvedValueOnce(sample())
                .mockImplementationOnce(() => new Promise((resolve) => (release = resolve))),
        };
        const { service } = setup(source);
        await service.connect(SAMPLE_ACCOUNT_ID);
        advanceMinutes(121);

        const first = service.sync("launch");
        const second = service.sync("manual");
        await vi.waitFor(() => expect(source.fetchProfile).toHaveBeenCalledTimes(2));
        release(sample({ masteryRank: 14 }));

        const [a, b] = await Promise.all([first, second]);
        expect(a).toBe(b);
        expect(source.fetchProfile).toHaveBeenCalledTimes(2);
    });

    it("is unavailable for accounts connected by file import", async () => {
        const { service, source } = setup();
        await service.importDocument(sampleProfileJson());

        const result = await service.sync("launch");

        expect(result.outcome).toBe("unavailable");
        expect(source?.fetchProfile).not.toHaveBeenCalled();
    });

    it("prunes snapshots beyond the retention limit", async () => {
        const { service } = setup();
        await service.importDocument(sampleProfileJson({ timePlayedSec: 0 }));

        for (let i = 1; i <= SNAPSHOT_RETENTION + 2; i += 1) {
            advanceMinutes(1);
            await service.importDocument(sampleProfileJson({ timePlayedSec: i }));
        }

        expect(await db.profileSnapshot.count()).toBe(SNAPSHOT_RETENTION);
        expect((await service.listSnapshots())[0]?.capturedAt).toBe(clock.toISOString());
    });
});

describe("import", () => {
    it("creates, adds, or recognizes unchanged files", async () => {
        const { service } = setup();

        expect((await service.importDocument(sampleProfileJson())).outcome).toBe("created");
        expect((await service.importDocument(sampleProfileJson())).outcome).toBe("unchanged");
        const added = await service.importDocument(sampleProfileJson({ masteryRank: 15 }));

        expect(added.outcome).toBe("added");
        expect(added.state.account).toMatchObject({ connectedVia: "import", masteryRank: 15 });
        expect(added.state.sync.liveSyncAvailable).toBe(false);
    });

    it("rejects unreadable files and files from another account", async () => {
        const { service } = setup();

        expect((await httpError(service.importDocument("hello"))).status).toBe(400);

        await service.importDocument(sampleProfileJson());
        expect((await httpError(service.importDocument(sampleProfileJson({ accountId: OTHER_ACCOUNT_ID })))).status).toBe(409);
        expect((await httpError(service.importDocument(sampleProfileJson({ accountId: null })))).status).toBe(409);
    });

    it("updates a live-connected account without touching the sync cooldown", async () => {
        const { service } = setup();
        await service.connect(SAMPLE_ACCOUNT_ID);
        advanceMinutes(5);

        const result = await service.importDocument(sampleProfileJson({ masteryRank: 20 }));

        expect(result.outcome).toBe("added");
        expect(result.state.sync.lastAttemptAt).toBe("2026-12-19T10:00:00.000Z");
        expect(result.state.sync.lastSuccessAt).toBe(clock.toISOString());
    });
});

describe("profile view, snapshots and disconnect", () => {
    it("re-normalizes snapshots written by an older normalizer", async () => {
        const { service } = setup();
        await service.importDocument(sampleProfileJson());
        await db.profileSnapshot.updateMany({ data: { normalizerVersion: 0, normalized: "{}" } });

        const view = await service.getProfileView();

        expect(view.profile.masteryXp.itemCount).toBe(6);
        expect((await db.profileSnapshot.findFirst())?.normalizerVersion).toBe(NORMALIZER_VERSION);
    });

    it("marks data older than a day as stale", async () => {
        const { service } = setup();
        await service.importDocument(sampleProfileJson());

        advanceMinutes(25 * 60);

        expect((await service.getProfileView()).stale).toBe(true);
    });

    it("deletes the profile and all snapshots on disconnect", async () => {
        const { service } = setup();
        await service.importDocument(sampleProfileJson());

        await service.disconnect();

        expect(await db.playerProfile.count()).toBe(0);
        expect(await db.profileSnapshot.count()).toBe(0);
        expect((await httpError(service.getProfileView())).status).toBe(404);
        expect((await httpError(service.disconnect())).status).toBe(404);
    });
});

describe("preferences", () => {
    it("validates and stores changes", async () => {
        const { service } = setup();

        expect(await service.updatePreferences({ cooldownMinutes: 240 })).toEqual({
            syncOnLaunch: true,
            cooldownMinutes: 240,
        });
        await expect(service.updatePreferences({ cooldownMinutes: 5 })).rejects.toThrow();
        expect((await service.getPreferences()).cooldownMinutes).toBe(240);
    });
});
