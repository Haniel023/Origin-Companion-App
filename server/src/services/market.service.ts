import type {
    CodexItemDetail,
    ListingSnapshot,
    MarketItemSummary,
    MarketItemView,
    MarketPreferences,
    MarketSearchResult,
    MarketStatus,
    MarketVariant,
    MarketWatchEntry,
    SetComparison,
    SetPartPrice,
    WatchlistItem,
    WatchlistRefreshResult,
} from "@origin-companion/shared";
import { z } from "zod";

import {
    closedHistory,
    farmAdvice,
    gameRefCandidates,
    summarizeOrders,
    toItemRow,
    toItemSummary,
    variantsFor,
} from "../engines/market/market-engine.js";
import {
    MARKET_ASSETS,
    MARKET_SITE,
    MarketBackoffError,
    MarketUpstreamError,
    type MarketSource,
    type RawMarketItemDetail,
    type RawOrder,
    type RawStatistic,
} from "../integrations/warframe-market/market-source.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import type { MarketItem, MarketRepository, MarketSnapshot, MarketWatch } from "../repositories/market.repository.js";
import { badGateway, badRequest, HttpError, notFound, serviceUnavailable, tooManyRequests } from "../utils/http-error.js";
import type { GameDataService } from "./game-data.service.js";

export const MARKET_ATTRIBUTION =
    "Market data from warframe.market: current listings and closed orders its users report. Origin Companion is not affiliated with warframe.market or Digital Extremes.";

const ITEMS_KEY = "market.items";
export const MARKET_PREFERENCES_KEY = "market.preferences";
export const ITEM_REFRESH_COOLDOWN_MS = 60 * 60_000;
const ITEMS_STALE_MS = 7 * 24 * 60 * 60_000;
export const ORDERS_TTL_MS = 5 * 60_000;
const STATISTICS_TTL_MS = 6 * 60 * 60_000;
const SET_TTL_MS = 24 * 60 * 60_000;
export const SNAPSHOT_INTERVAL_MS = 15 * 60_000;
const SNAPSHOT_DAYS = 90;
export const WATCH_LIMIT = 30;

export const MARKET_PLATFORMS = ["pc", "ps4", "xbox", "switch", "mobile"] as const;
export const DEFAULT_MARKET_PREFERENCES: MarketPreferences = { platform: "pc", crossplay: true };
export const marketPreferencesSchema = z.object({ platform: z.enum(MARKET_PLATFORMS), crossplay: z.boolean() });

const itemsStateSchema = z.object({
    fetchedAt: z.string().nullable().default(null),
    lastAttemptAt: z.string().nullable().default(null),
    lastError: z.string().nullable().default(null),
});
type ItemsState = z.infer<typeof itemsStateSchema>;

export interface MarketServiceDeps {
    repository: MarketRepository;
    settings: AppSettingRepository;
    source: MarketSource;
    gameData: Pick<GameDataService, "getItem">;
    now?: () => Date;
}

export interface VariantRequest {
    rank?: number;
    subtype?: string;
}

export interface WatchUpdate {
    slug: string;
    rank: number | null;
    subtype: string | null;
    targetPrice: number | null;
}

export interface MarketService {
    getStatus(): Promise<MarketStatus>;
    refreshItems(): Promise<MarketStatus>;
    search(query: string, limit: number, offset: number): Promise<MarketSearchResult>;
    getItemView(slug: string, variant: VariantRequest): Promise<MarketItemView>;
    compareSet(slug: string): Promise<SetComparison>;
    getPreferences(): Promise<MarketPreferences>;
    updatePreferences(changes: Partial<MarketPreferences>): Promise<MarketPreferences>;
    listWatch(): Promise<WatchlistItem[]>;
    setWatch(update: WatchUpdate): Promise<MarketWatchEntry>;
    removeWatch(slug: string): Promise<void>;
    refreshWatch(): Promise<WatchlistRefreshResult>;
}

interface Cached<T> {
    at: number;
    value: T;
}

function parseJsonArray(text: string | null): string[] {
    if (!text) return [];
    try {
        const value: unknown = JSON.parse(text);
        return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
    } catch {
        return [];
    }
}

function summary(row: MarketItem): MarketItemSummary {
    return toItemSummary(
        {
            slug: row.slug,
            name: row.name,
            gameRef: row.gameRef,
            tags: parseJsonArray(row.tags),
            maxRank: row.maxRank,
            subtypes: parseJsonArray(row.subtypes),
            ducats: row.ducats,
            vaulted: row.vaulted,
            thumb: row.thumb,
        },
        MARKET_ASSETS
    );
}

function toSnapshot(row: MarketSnapshot): ListingSnapshot {
    return {
        capturedAt: row.capturedAt.toISOString(),
        lowestSell: row.lowestSell,
        medianSell: row.medianSell,
        highestBuy: row.highestBuy,
        sellCount: row.sellCount,
        buyCount: row.buyCount,
    };
}

function toWatchEntry(row: MarketWatch): MarketWatchEntry {
    return {
        slug: row.slug,
        rank: row.rank,
        subtype: row.subtype,
        targetPrice: row.targetPrice,
        createdAt: row.createdAt.toISOString(),
    };
}

/** Turns upstream failures into answers the client can show. */
function upstreamError(error: unknown): Error {
    if (error instanceof MarketBackoffError) return serviceUnavailable(error.message, error.retryAfterSeconds);
    if (error instanceof MarketUpstreamError) return error.status === 404 ? notFound(error.message) : badGateway(error.message);
    return error instanceof Error ? error : new Error(String(error));
}

export function createMarketService(deps: MarketServiceDeps): MarketService {
    const { repository, settings, source, gameData } = deps;
    const now = deps.now ?? (() => new Date());

    const ordersCache = new Map<string, Cached<RawOrder[]>>();
    const statisticsCache = new Map<string, Cached<RawStatistic[]>>();
    const setCache = new Map<string, Cached<RawMarketItemDetail[]>>();
    let refreshing: Promise<void> | null = null;

    const itemsState = async (): Promise<ItemsState> =>
        (await settings.get(ITEMS_KEY, itemsStateSchema)) ?? { fetchedAt: null, lastAttemptAt: null, lastError: null };

    async function getPreferences(): Promise<MarketPreferences> {
        return (await settings.get(MARKET_PREFERENCES_KEY, marketPreferencesSchema)) ?? DEFAULT_MARKET_PREFERENCES;
    }

    async function cached<T>(cache: Map<string, Cached<T>>, key: string, ttl: number, load: () => Promise<T>) {
        const hit = cache.get(key);
        if (hit && now().getTime() - hit.at < ttl) return { value: hit.value, at: new Date(hit.at), cached: true };
        const value = await load();
        const at = now().getTime();
        cache.set(key, { at, value });
        return { value, at: new Date(at), cached: false };
    }

    const ordersFor = (slug: string, preferences: MarketPreferences) =>
        cached(ordersCache, `${slug}|${preferences.platform}|${preferences.crossplay}`, ORDERS_TTL_MS, () =>
            source.fetchOrders(slug, preferences)
        );

    async function requireItem(slug: string): Promise<MarketItem> {
        const row = await repository.get(slug);
        if (row) return row;
        if ((await repository.count()) === 0) throw new HttpError(409, "Download the market item list first.");
        throw notFound("That item is not on warframe.market's item list.");
    }

    /** Always resolves to one concrete variant so prices of different ranks or subtypes are never mixed. */
    function chooseVariant(item: MarketItemSummary, request: VariantRequest): MarketVariant {
        const ranked = item.maxRank !== null && item.maxRank > 0;
        if (request.rank !== undefined && (!ranked || request.rank > (item.maxRank ?? 0))) {
            throw badRequest(ranked ? `Rank must be between 0 and ${item.maxRank}.` : "This item has no ranks.");
        }
        if (request.subtype !== undefined && !item.subtypes.includes(request.subtype)) throw badRequest("Unknown variant for this item.");
        const fallback = variantsFor(item)[0]!;
        return {
            rank: ranked ? (request.rank ?? fallback.rank) : null,
            subtype: item.subtypes.length > 0 ? (request.subtype ?? fallback.subtype) : null,
        };
    }

    /** Records a listing snapshot at most every SNAPSHOT_INTERVAL_MS per item, variant and platform. */
    async function recordSnapshot(slug: string, variant: MarketVariant, preferences: MarketPreferences, orders: RawOrder[], at: Date) {
        const key = { slug, rank: variant.rank, subtype: variant.subtype, ...preferences };
        const latest = await repository.latestSnapshot(key);
        if (latest && at.getTime() - latest.capturedAt.getTime() < SNAPSHOT_INTERVAL_MS) return;
        const book = summarizeOrders(orders, variant);
        await repository.addSnapshot(key, {
            capturedAt: at,
            sellCount: book.sell.count,
            buyCount: book.buy.count,
            lowestSell: book.sell.best,
            medianSell: book.sell.medianOfBest,
            highestBuy: book.buy.best,
        });
    }

    async function matchGameItem(gameRef: string): Promise<CodexItemDetail | null> {
        for (const candidate of gameRefCandidates(gameRef)) {
            try {
                return await gameData.getItem(candidate);
            } catch (error) {
                if (error instanceof HttpError && error.status === 404) continue;
                throw error;
            }
        }
        return null;
    }

    async function getStatus(): Promise<MarketStatus> {
        const [state, count, preferences] = await Promise.all([itemsState(), repository.count(), getPreferences()]);
        const fetchedAt = state.fetchedAt ? new Date(state.fetchedAt) : null;
        const nextAllowed = state.lastAttemptAt ? new Date(new Date(state.lastAttemptAt).getTime() + ITEM_REFRESH_COOLDOWN_MS) : null;
        return {
            itemsAvailable: count > 0,
            itemCount: count,
            itemsFetchedAt: state.fetchedAt,
            itemsStale: fetchedAt !== null && now().getTime() - fetchedAt.getTime() > ITEMS_STALE_MS,
            refreshing: refreshing !== null,
            lastError: state.lastError,
            nextRefreshAllowedAt: nextAllowed && nextAllowed > now() ? nextAllowed.toISOString() : null,
            backoffUntil: source.backoffUntil()?.toISOString() ?? null,
            preferences,
            attribution: MARKET_ATTRIBUTION,
        };
    }

    return {
        getStatus,
        getPreferences,

        async refreshItems() {
            if (refreshing) {
                await refreshing;
                return getStatus();
            }
            const state = await itemsState();
            if (state.lastAttemptAt) {
                const wait = new Date(state.lastAttemptAt).getTime() + ITEM_REFRESH_COOLDOWN_MS - now().getTime();
                if (wait > 0) {
                    throw tooManyRequests("The market item list was downloaded recently. Try again later.", Math.ceil(wait / 1000));
                }
            }

            const attempt = now().toISOString();
            refreshing = (async () => {
                try {
                    const items = await source.fetchItems();
                    if (items.length === 0) throw new MarketUpstreamError("warframe.market sent an empty item list.");
                    await repository.replaceItems(items.map(toItemRow));
                    await settings.set(ITEMS_KEY, { fetchedAt: now().toISOString(), lastAttemptAt: attempt, lastError: null });
                } catch (error) {
                    const message = error instanceof Error ? error.message : "The item list could not be downloaded.";
                    await settings.set(ITEMS_KEY, { ...state, lastAttemptAt: attempt, lastError: message });
                    throw upstreamError(error);
                }
            })();

            try {
                await refreshing;
            } finally {
                refreshing = null;
            }
            return getStatus();
        },

        async search(query, limit, offset) {
            const { items, total } = await repository.search(query, limit, offset);
            return { items: items.map(summary), total };
        },

        async getItemView(slug, request) {
            const row = await requireItem(slug);
            const item = summary(row);
            const variant = chooseVariant(item, request);
            const preferences = await getPreferences();

            let orders: Awaited<ReturnType<typeof ordersFor>>;
            try {
                orders = await ordersFor(slug, preferences);
            } catch (error) {
                throw upstreamError(error);
            }
            await recordSnapshot(slug, variant, preferences, orders.value, orders.at);

            let closed: RawStatistic[] = [];
            let closedFetchedAt: string | null = null;
            let closedError: string | null = null;
            try {
                const statistics = await cached(statisticsCache, `${slug}|${preferences.platform}|${preferences.crossplay}`, STATISTICS_TTL_MS, () =>
                    source.fetchStatistics(slug, preferences)
                );
                closed = statistics.value;
                closedFetchedAt = statistics.at.toISOString();
            } catch (error) {
                closedError = error instanceof Error ? error.message : "Price history could not be loaded.";
            }

            const since = new Date(now().getTime() - SNAPSHOT_DAYS * 24 * 60 * 60_000);
            const [snapshots, gameItem, watch] = await Promise.all([
                repository.snapshotsSince({ slug, rank: variant.rank, subtype: variant.subtype, ...preferences }, since),
                matchGameItem(item.gameRef),
                repository.getWatch(slug),
            ]);

            return {
                item,
                wikiUrl: gameItem?.wikiUrl ?? null,
                marketUrl: `${MARKET_SITE}/items/${slug}`,
                variants: variantsFor(item),
                orders: { ...summarizeOrders(orders.value, variant), fetchedAt: orders.at.toISOString(), cached: orders.cached },
                history: {
                    closed: closedHistory(closed, variant),
                    closedFetchedAt,
                    closedError,
                    snapshots: snapshots.map(toSnapshot),
                },
                farm: farmAdvice(gameItem, { isSet: item.tags.includes("set") }),
                watch: watch ? toWatchEntry(watch) : null,
                preferences,
            };
        },

        async compareSet(slug) {
            const row = await requireItem(slug);
            if (!parseJsonArray(row.tags).includes("set")) throw badRequest("That item is not a set.");
            const preferences = await getPreferences();

            try {
                const structure = await cached(setCache, slug, SET_TTL_MS, () => source.fetchSet(slug));
                const parts = structure.value.filter((part) => part.slug !== slug && part.setRoot !== true);
                if (parts.length === 0) throw badGateway("warframe.market did not list the parts of this set.");

                const price = async (entry: { slug: string; name: string; quantity: number }): Promise<SetPartPrice> => {
                    const orders = await ordersFor(entry.slug, preferences);
                    const book = summarizeOrders(orders.value, { rank: null, subtype: null });
                    return { ...entry, medianOfBest: book.sell.medianOfBest, best: book.sell.best, sampleSize: book.sell.sampleSize };
                };

                const set = await price({ slug, name: row.name, quantity: 1 });
                const partPrices: SetPartPrice[] = [];
                for (const part of parts) {
                    partPrices.push(await price({ slug: part.slug, name: part.i18n.en.name, quantity: part.quantityInSet ?? 1 }));
                }
                const complete = partPrices.every((part) => part.medianOfBest !== null);
                return {
                    set,
                    parts: partPrices,
                    partsTotal: complete
                        ? Math.round(partPrices.reduce((sum, part) => sum + part.medianOfBest! * part.quantity, 0) * 10) / 10
                        : null,
                    fetchedAt: now().toISOString(),
                };
            } catch (error) {
                if (error instanceof HttpError) throw error;
                throw upstreamError(error);
            }
        },

        async updatePreferences(changes) {
            const next = marketPreferencesSchema.parse({ ...(await getPreferences()), ...changes });
            await settings.set(MARKET_PREFERENCES_KEY, next);
            return next;
        },

        async listWatch() {
            const [rows, preferences] = await Promise.all([repository.listWatch(), getPreferences()]);
            const items = new Map((await repository.getBySlugs(rows.map((row) => row.slug))).map((item) => [item.slug, summary(item)]));

            return Promise.all(
                rows.map(async (row) => {
                    const latestRow = await repository.latestSnapshot({ slug: row.slug, rank: row.rank, subtype: row.subtype, ...preferences });
                    const latest = latestRow ? toSnapshot(latestRow) : null;
                    return {
                        ...toWatchEntry(row),
                        item: items.get(row.slug) ?? null,
                        latest,
                        atTarget: row.targetPrice !== null && latest?.medianSell != null && latest.medianSell <= row.targetPrice,
                    };
                })
            );
        },

        async setWatch(update) {
            const item = summary(await requireItem(update.slug));
            // Ranked and refined items are always watched as one variant, so prices are never mixed.
            const variant = chooseVariant(item, {
                ...(update.rank !== null ? { rank: update.rank } : {}),
                ...(update.subtype !== null ? { subtype: update.subtype } : {}),
            });
            if (!(await repository.getWatch(update.slug)) && (await repository.listWatch()).length >= WATCH_LIMIT) {
                throw badRequest(`The watchlist holds up to ${WATCH_LIMIT} items.`);
            }
            return toWatchEntry(
                await repository.upsertWatch({ slug: update.slug, rank: variant.rank, subtype: variant.subtype, targetPrice: update.targetPrice })
            );
        },

        async removeWatch(slug) {
            if (!(await repository.removeWatch(slug))) throw notFound("That item is not on your watchlist.");
        },

        async refreshWatch() {
            const [rows, preferences] = await Promise.all([repository.listWatch(), getPreferences()]);
            const result: WatchlistRefreshResult = { refreshed: 0, failed: 0, skipped: 0 };

            for (const [index, row] of rows.entries()) {
                try {
                    const orders = await ordersFor(row.slug, preferences);
                    await recordSnapshot(row.slug, { rank: row.rank, subtype: row.subtype }, preferences, orders.value, orders.at);
                    result.refreshed += 1;
                } catch (error) {
                    if (error instanceof MarketBackoffError) {
                        result.skipped = rows.length - index;
                        break;
                    }
                    result.failed += 1;
                }
            }
            return result;
        },
    };
}
