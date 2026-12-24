import type { CodexItemDetail, CodexSearchResult, GameDataStatus } from "@origin-companion/shared";
import { z } from "zod";

import { env } from "../config/env.js";
import { relatedIdentifiers, toCodexDetail, toCodexSummary, type StoredGameItem } from "../engines/game-data/codex-detail.js";
import type { ItemMetadata } from "../engines/game-data/enrich-profile.js";
import { toGameItemRows } from "../engines/game-data/game-items.js";
import {
    EMPTY_REFERENCE,
    parseSolNodes,
    parseSyndicateNames,
    type GameReference,
} from "../engines/game-data/reference.js";
import { GameDataSourceError, WFCD_REPOSITORY, type GameDataSource } from "../integrations/wfcd/wfcd-items-source.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import type { GameItem, GameItemRepository, GameItemSummaryRow } from "../repositories/game-item.repository.js";
import { notFound, tooManyRequests } from "../utils/http-error.js";

export const GAME_DATA_ATTRIBUTION =
    "Item data from WFCD warframe-items and node and syndicate names from WFCD warframe-worldstate-data " +
    "(both MIT license). Warframe and related names are trademarks of " +
    "Digital Extremes Ltd. Drop chances come from Digital Extremes' published drop tables as compiled " +
    "by WFCD and can change with game updates.";

/** Minimum time between successful refreshes, and after a failure. */
export const REFRESH_COOLDOWN_MS = 60 * 60 * 1000;
export const RETRY_AFTER_FAILURE_MS = 60 * 1000;
export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
/** A refresh with fewer items than this share of the current dataset is rejected as suspicious. */
const MIN_REPLACEMENT_SHARE = 0.5;

const DATASET_KEY = "game-data.dataset";
const ATTEMPT_KEY = "game-data.attempt";

const datasetSchema = z.object({
    fetchedAt: z.iso.datetime(),
    sourceRef: z.string(),
    sourceUpdatedAt: z.string().nullable(),
    itemCount: z.number().int(),
    skipped: z.number().int(),
    files: z.array(z.object({ file: z.string(), items: z.number().int() })),
    // Added with the reference tables; older stored datasets lack them.
    referenceRef: z.string().nullable().default(null),
    referenceUpdatedAt: z.string().nullable().default(null),
});
const attemptSchema = z.object({ at: z.iso.datetime(), error: z.string().nullable() });

type DatasetInfo = z.infer<typeof datasetSchema>;

export interface GameDataServiceDeps {
    items: GameItemRepository;
    settings: AppSettingRepository;
    source: GameDataSource;
    now?: () => Date;
}

export interface MetadataLookup {
    metadata: Map<string, ItemMetadata>;
    /** Syndicate tag → official name, from the reference tables. */
    syndicates: Map<string, string>;
    fetchedAt: string | null;
}

export interface GameDataService {
    getStatus(): Promise<GameDataStatus>;
    /** Starts a background refresh and returns the status straight away. */
    refresh(): Promise<GameDataStatus>;
    /** Resolves when the running refresh (if any) has finished. */
    waitForRefresh(): Promise<void>;
    search(options: { query: string; category: string | null; limit: number; offset: number }): Promise<CodexSearchResult>;
    getItem(uniqueName: string): Promise<CodexItemDetail>;
    lookup(uniqueNames: string[]): Promise<MetadataLookup>;
    /** When the stored data was downloaded; null when there is none. */
    fetchedAt(): Promise<string | null>;
    listCategory(category: string): Promise<GameItem[]>;
    listMasterable(): Promise<GameItemSummaryRow[]>;
    /** Stored entries with their full source data, for recipes and build guides. */
    getRawItems(uniqueNames: string[]): Promise<GameItem[]>;
    findByNames(category: string, names: string[]): Promise<GameItem[]>;
    /** Parsed reference tables; empty when not downloaded yet. */
    reference(): Promise<GameReference>;
}

export function createGameDataService(deps: GameDataServiceDeps): GameDataService {
    const { items, settings, source } = deps;
    const now = deps.now ?? (() => new Date());
    let job: Promise<void> | null = null;
    let referenceCache: Promise<GameReference> | null = null;

    async function loadReference(): Promise<GameReference> {
        const read = async (key: string) => {
            const text = await items.getReference(key);
            if (text === null) return null;
            try {
                return JSON.parse(text) as unknown;
            } catch {
                return null;
            }
        };
        const [solNodes, syndicates] = await Promise.all([read("solNodes"), read("syndicatesData")]);
        if (solNodes === null && syndicates === null) return EMPTY_REFERENCE;
        return { solNodes: parseSolNodes(solNodes), syndicates: parseSyndicateNames(syndicates) };
    }

    function reference(): Promise<GameReference> {
        referenceCache ??= loadReference().catch((error: unknown) => {
            referenceCache = null;
            throw error;
        });
        return referenceCache;
    }

    const loadDataset = () => settings.get(DATASET_KEY, datasetSchema);
    const loadAttempt = () => settings.get(ATTEMPT_KEY, attemptSchema);

    async function nextAllowedAt(): Promise<Date | null> {
        const attempt = await loadAttempt();
        if (!attempt) return null;
        const wait = attempt.error ? RETRY_AFTER_FAILURE_MS : REFRESH_COOLDOWN_MS;
        const at = new Date(Date.parse(attempt.at) + wait);
        return at.getTime() > now().getTime() ? at : null;
    }

    async function runRefresh(startedAt: Date): Promise<void> {
        try {
            const dataset = await source.fetchDataset();
            const imported = toGameItemRows(dataset.files);
            const current = await items.count();

            if (imported.rows.length === 0 || imported.rows.length < current * MIN_REPLACEMENT_SHARE) {
                throw new GameDataSourceError(
                    `The download contained ${imported.rows.length} items, far fewer than the ${current} stored; the current data was kept.`
                );
            }

            await items.replaceAll(
                imported.rows,
                dataset.reference.files.map(({ file, data }) => ({ key: file, data: JSON.stringify(data) }))
            );
            referenceCache = null;
            await settings.set(DATASET_KEY, {
                fetchedAt: now().toISOString(),
                sourceRef: dataset.ref,
                sourceUpdatedAt: dataset.updatedAt,
                itemCount: imported.rows.length,
                skipped: imported.skipped,
                files: imported.files,
                referenceRef: dataset.reference.files.length > 0 ? dataset.reference.ref : null,
                referenceUpdatedAt: dataset.reference.files.length > 0 ? dataset.reference.updatedAt : null,
            } satisfies DatasetInfo);
            await settings.set(ATTEMPT_KEY, { at: startedAt.toISOString(), error: null });
        } catch (error) {
            const message =
                error instanceof GameDataSourceError ? error.message : "The game data could not be imported.";
            if (env.NODE_ENV !== "test") {
                console.error(`[game-data] refresh failed (${error instanceof Error ? error.name : typeof error})`);
            }
            await settings.set(ATTEMPT_KEY, { at: startedAt.toISOString(), error: message });
        }
    }

    async function getStatus(): Promise<GameDataStatus> {
        const [dataset, attempt, itemCount, categories, next] = await Promise.all([
            loadDataset(),
            loadAttempt(),
            items.count(),
            items.categoryCounts(),
            nextAllowedAt(),
        ]);

        return {
            available: itemCount > 0,
            itemCount,
            fetchedAt: dataset?.fetchedAt ?? null,
            sourceRef: dataset?.sourceRef ?? null,
            sourceUpdatedAt: dataset?.sourceUpdatedAt ?? null,
            referenceRef: dataset?.referenceRef ?? null,
            stale: dataset ? now().getTime() - Date.parse(dataset.fetchedAt) > STALE_AFTER_MS : false,
            refreshing: job !== null,
            lastError: attempt?.error ?? null,
            nextRefreshAllowedAt: job ? null : (next?.toISOString() ?? null),
            categories,
            attribution: GAME_DATA_ATTRIBUTION,
        };
    }

    return {
        getStatus,

        async refresh() {
            if (!job) {
                const next = await nextAllowedAt();
                if (next) {
                    throw tooManyRequests(
                        "Game data was refreshed recently. Try again later.",
                        (next.getTime() - now().getTime()) / 1000
                    );
                }

                const startedAt = now();
                await settings.set(ATTEMPT_KEY, { at: startedAt.toISOString(), error: null });
                job = runRefresh(startedAt).finally(() => {
                    job = null;
                });
            }
            return getStatus();
        },

        async waitForRefresh() {
            await job;
        },

        async search(options) {
            const result = await items.search(options);
            return { items: result.items.map(toCodexSummary), total: result.total };
        },

        async getItem(uniqueName) {
            const item = await items.get(uniqueName);
            if (!item || item.excludeFromCodex) {
                throw notFound("That item is not in the local game data.");
            }

            const related = new Map<string, StoredGameItem>(
                (await items.getMany(relatedIdentifiers(item))).map((entry) => [entry.uniqueName, entry])
            );
            const dataset = await loadDataset();

            return toCodexDetail(item, related, {
                name: `WFCD ${WFCD_REPOSITORY.split("/")[1]}`,
                ref: dataset?.sourceRef ?? null,
                fetchedAt: dataset?.fetchedAt ?? null,
            });
        },

        async lookup(uniqueNames) {
            const [summaries, dataset, tables] = await Promise.all([
                items.getSummaries(uniqueNames),
                loadDataset(),
                reference(),
            ]);
            return {
                metadata: new Map(summaries.map((summary) => [summary.uniqueName, summary])),
                syndicates: tables.syndicates,
                fetchedAt: dataset?.fetchedAt ?? null,
            };
        },

        async fetchedAt() {
            if ((await items.count()) === 0) return null;
            return (await loadDataset())?.fetchedAt ?? null;
        },

        listCategory: (category) => items.listCategory(category),
        listMasterable: () => items.listMasterable(),
        getRawItems: (uniqueNames) => items.getMany(uniqueNames),
        findByNames: (category, names) => items.findByNames(category, names),
        reference,
    };
}
