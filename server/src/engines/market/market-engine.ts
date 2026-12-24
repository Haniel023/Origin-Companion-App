import type {
    ClosedOrderDay,
    CodexDrop,
    FarmAdvice,
    FarmSource,
    MarketItemSummary,
    MarketListing,
    MarketVariant,
    OrderSideSummary,
} from "@origin-companion/shared";

import type { RawMarketItem, RawOrder, RawStatistic } from "../../integrations/warframe-market/market-source.js";

/** How many of the best in-game prices the robust median uses. */
export const BEST_SAMPLE = 5;
const TOP_LISTINGS = 5;
const MAX_FARM_SOURCES = 5;

export function median(values: number[]): number | null {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const value = sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
    return Math.round(value * 10) / 10;
}

export function toItemSummary(item: {
    slug: string;
    name: string;
    gameRef: string;
    tags: string[];
    maxRank: number | null;
    subtypes: string[];
    ducats: number | null;
    vaulted: boolean | null;
    thumb: string | null;
}, assetBase: string): MarketItemSummary {
    return {
        slug: item.slug,
        name: item.name,
        tags: item.tags,
        maxRank: item.maxRank,
        subtypes: item.subtypes,
        ducats: item.ducats,
        vaulted: item.vaulted,
        thumbUrl: item.thumb ? `${assetBase}${item.thumb}` : null,
        gameRef: item.gameRef,
    };
}

export interface MarketItemRow {
    id: string;
    slug: string;
    name: string;
    nameLower: string;
    gameRef: string;
    tags: string;
    maxRank: number | null;
    ducats: number | null;
    vaulted: boolean | null;
    bulkTradable: boolean;
    subtypes: string | null;
    thumb: string | null;
}

export function toItemRow(item: RawMarketItem): MarketItemRow {
    return {
        id: item.id,
        slug: item.slug,
        name: item.i18n.en.name,
        nameLower: item.i18n.en.name.toLowerCase(),
        gameRef: item.gameRef,
        tags: JSON.stringify(item.tags),
        maxRank: item.maxRank ?? null,
        ducats: item.ducats ?? null,
        vaulted: item.vaulted ?? null,
        bulkTradable: item.bulkTradable ?? false,
        subtypes: item.subtypes && item.subtypes.length > 0 ? JSON.stringify(item.subtypes) : null,
        thumb: item.i18n.en.thumb ?? null,
    };
}

/** Variants worth pricing separately: unranked and max rank for mods and arcanes, each subtype otherwise. */
/**
 * Variants priced separately: unranked and max rank for ranked items, each subtype (relic refinement,
 * mod variants) on its own, and both together when an item has ranks and subtypes. The first is the default.
 */
export function variantsFor(item: Pick<MarketItemSummary, "maxRank" | "subtypes">): MarketVariant[] {
    const ranks = item.maxRank !== null && item.maxRank > 0 ? [0, item.maxRank] : [null];
    const subtypes = item.subtypes.length > 0 ? item.subtypes : [null];
    return subtypes.flatMap((subtype) => ranks.map((rank) => ({ rank, subtype })));
}

export function matchesVariant(order: Pick<RawOrder, "rank" | "subtype">, variant: MarketVariant): boolean {
    if (variant.rank !== null && (order.rank ?? 0) !== variant.rank) return false;
    if (variant.subtype !== null && order.subtype !== variant.subtype) return false;
    return true;
}

const isLive = (order: RawOrder): order is RawOrder & { user: { status: "ingame" | "online" } } =>
    order.user.status === "ingame" || order.user.status === "online";

function side(orders: RawOrder[], type: "sell" | "buy"): OrderSideSummary {
    const better = type === "sell" ? (a: number, b: number) => a - b : (a: number, b: number) => b - a;
    const live = orders.filter((order) => order.type === type && isLive(order)).sort((a, b) => better(a.platinum, b.platinum));
    const ingame = live.filter((order) => order.user.status === "ingame");
    // Prices from players who can trade now; online-only players are the fallback.
    const pool = ingame.length > 0 ? ingame : live;
    const sample = pool.slice(0, BEST_SAMPLE).map((order) => order.platinum);

    const top: MarketListing[] = live.slice(0, TOP_LISTINGS).map((order) => ({
        platinum: order.platinum,
        quantity: order.quantity,
        status: order.user.status as "ingame" | "online",
        platform: order.user.platform,
        crossplay: order.user.crossplay,
        updatedAt: order.updatedAt,
    }));

    return {
        count: live.length,
        ingameCount: ingame.length,
        best: pool[0]?.platinum ?? null,
        medianOfBest: median(sample),
        sampleSize: sample.length,
        top,
    };
}

export function summarizeOrders(orders: RawOrder[], variant: MarketVariant) {
    const matching = orders.filter((order) => matchesVariant(order, variant));
    return { variant, sell: side(matching, "sell"), buy: side(matching, "buy"), totalListings: orders.length };
}

/** Daily closed-order figures for one variant, oldest first. */
export function closedHistory(statistics: RawStatistic[], variant: MarketVariant): ClosedOrderDay[] {
    return statistics
        .filter((entry) => {
            if (variant.rank !== null && (entry.mod_rank ?? 0) !== variant.rank) return false;
            if (variant.subtype !== null && entry.subtype !== undefined && entry.subtype !== variant.subtype) return false;
            return true;
        })
        .map((entry) => ({
            date: entry.datetime.slice(0, 10),
            volume: entry.volume,
            median: entry.median,
            min: entry.min_price,
            max: entry.max_price,
            average: entry.avg_price,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
}

/** Runs needed for one drop: the average, and the count within which 90% of players have it. */
export function runsFor(chancePercent: number): { expected: number; within90: number } {
    const p = Math.min(Math.max(chancePercent / 100, 0.0001), 1);
    return {
        expected: Math.round((1 / p) * 10) / 10,
        within90: p >= 1 ? 1 : Math.ceil(Math.log(0.1) / Math.log(1 - p)),
    };
}

export function farmAdvice(
    gameItem: { name: string; tradable: boolean; drops: CodexDrop[] } | null,
    options: { isSet: boolean }
): FarmAdvice {
    if (options.isSet) {
        return {
            gameItemName: gameItem?.name ?? null,
            tradable: gameItem?.tradable ?? null,
            sources: [],
            notes: ["Sets are farmed part by part. Open each part for its drop chances, or compare the set with its parts."],
        };
    }
    if (!gameItem) {
        return {
            gameItemName: null,
            tradable: null,
            sources: [],
            notes: ["This item is not in the local game data, so there are no drop chances. Download or update the game data in the Codex."],
        };
    }

    const seen = new Set<string>();
    const sources: FarmSource[] = gameItem.drops
        .filter((drop): drop is CodexDrop & { chance: number } => drop.chance !== null && drop.chance > 0)
        .sort((a, b) => b.chance - a.chance || a.location.localeCompare(b.location))
        .filter((drop) => (seen.has(drop.location) ? false : (seen.add(drop.location), true)))
        .slice(0, MAX_FARM_SOURCES)
        .map((drop) => {
            const runs = runsFor(drop.chance);
            return {
                location: drop.location,
                chance: drop.chance,
                expectedRuns: runs.expected,
                runs90: runs.within90,
                isRelic: /\bRelic\b/.test(drop.location),
            };
        });

    const notes: string[] = [];
    if (sources.length === 0) {
        notes.push("No drop locations in the game data: it may come from a vendor, a syndicate, crafting or an event.");
    }
    if (sources.some((source) => source.isRelic)) {
        notes.push("Relic chances are per relic opened and assume you already have the relic. Refinement changes the odds.");
    }
    if (sources.length > 0) {
        notes.push("Drop chances come from the community game data. Luck varies: some players need far more runs than the average.");
    }
    return { gameItemName: gameItem.name, tradable: gameItem.tradable, sources, notes };
}

/**
 * Candidate game data names for a warframe.market item. Prime part blueprints are listed by
 * warframe.market under their recipe (…HelmetBlueprint) while the game data uses …HelmetComponent.
 */
export function gameRefCandidates(gameRef: string): string[] {
    if (!gameRef) return [];
    const candidates = [gameRef];
    if (/Blueprint$/.test(gameRef) && !/PrimeBlueprint$/.test(gameRef)) candidates.push(gameRef.replace(/Blueprint$/, "Component"));
    return candidates;
}
