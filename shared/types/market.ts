/**
 * Market data from warframe.market: listings (asks and bids), reported closed orders and
 * snapshots collected locally. None of these are verified completed trades.
 */

export type MarketPlatform = "pc" | "ps4" | "xbox" | "switch" | "mobile";

export interface MarketPreferences {
    platform: MarketPlatform;
    /** Include players from other platforms who allow cross-play trading. */
    crossplay: boolean;
}

export interface MarketStatus {
    itemsAvailable: boolean;
    itemCount: number;
    itemsFetchedAt: string | null;
    /** The item list is older than a week. */
    itemsStale: boolean;
    refreshing: boolean;
    lastError: string | null;
    /** Earliest time the item list can be downloaded again. */
    nextRefreshAllowedAt: string | null;
    /** Set while warframe.market has asked this app to slow down; no requests are sent until then. */
    backoffUntil: string | null;
    preferences: MarketPreferences;
    attribution: string;
}

export interface MarketItemSummary {
    slug: string;
    name: string;
    tags: string[];
    maxRank: number | null;
    subtypes: string[];
    ducats: number | null;
    vaulted: boolean | null;
    thumbUrl: string | null;
    /** WFCD unique name, used to match game data. */
    gameRef: string;
}

export interface MarketSearchResult {
    items: MarketItemSummary[];
    total: number;
}

/** One listing, without any user identity: only what helps judge availability. */
export interface MarketListing {
    platinum: number;
    quantity: number;
    /** "ingame" can trade now; "online" is on the website. */
    status: "ingame" | "online";
    platform: string;
    crossplay: boolean;
    updatedAt: string;
}

export interface OrderSideSummary {
    /** Listings from players in game or online. */
    count: number;
    ingameCount: number;
    /** Cheapest ask or highest bid from players in game (or online when nobody is in game). */
    best: number | null;
    /** Median of the five best in-game prices: steadier than the single best. */
    medianOfBest: number | null;
    /** How many prices the median uses. */
    sampleSize: number;
    top: MarketListing[];
}

export interface MarketVariant {
    rank: number | null;
    subtype: string | null;
}

export interface MarketOrderBook {
    variant: MarketVariant;
    sell: OrderSideSummary;
    buy: OrderSideSummary;
    /** All listings for the item, including offline players and other variants. */
    totalListings: number;
    fetchedAt: string;
    /** True when served from the short-lived cache. */
    cached: boolean;
}

/** Daily figures from orders that sellers marked as sold on warframe.market. Reported, not verified. */
export interface ClosedOrderDay {
    date: string;
    volume: number;
    median: number;
    min: number;
    max: number;
    average: number;
}

/** Local snapshot of listings at the time you looked. */
export interface ListingSnapshot {
    capturedAt: string;
    lowestSell: number | null;
    medianSell: number | null;
    highestBuy: number | null;
    sellCount: number;
    buyCount: number;
}

export interface MarketHistory {
    closed: ClosedOrderDay[];
    /** Null when the statistics could not be loaded. */
    closedFetchedAt: string | null;
    closedError: string | null;
    snapshots: ListingSnapshot[];
}

export interface FarmSource {
    location: string;
    /** Percent chance per run or per relic opened (0–100). */
    chance: number;
    /** Average runs to get one. */
    expectedRuns: number;
    /** Runs within which 90% of players get one. */
    runs90: number;
    isRelic: boolean;
}

export interface FarmAdvice {
    /** Matched game data item, or null when the item is not in the local game data. */
    gameItemName: string | null;
    tradable: boolean | null;
    sources: FarmSource[];
    /** Notes about vendors or other sources when there are no drops. */
    notes: string[];
}

export interface MarketItemView {
    item: MarketItemSummary;
    wikiUrl: string | null;
    marketUrl: string;
    variants: MarketVariant[];
    orders: MarketOrderBook;
    history: MarketHistory;
    farm: FarmAdvice;
    watch: MarketWatchEntry | null;
    preferences: MarketPreferences;
}

export interface SetPartPrice {
    slug: string;
    name: string;
    /** How many of this part the set needs. */
    quantity: number;
    medianOfBest: number | null;
    best: number | null;
    sampleSize: number;
}

export interface SetComparison {
    set: SetPartPrice;
    parts: SetPartPrice[];
    /** Sum of the parts' medians, or null when a part has no in-game asks. */
    partsTotal: number | null;
    fetchedAt: string;
}

export interface MarketWatchEntry {
    slug: string;
    rank: number | null;
    subtype: string | null;
    targetPrice: number | null;
    createdAt: string;
}

export interface WatchlistItem extends MarketWatchEntry {
    item: MarketItemSummary | null;
    latest: ListingSnapshot | null;
    /** True when the latest in-game median is at or below the target. */
    atTarget: boolean;
}

export interface WatchlistRefreshResult {
    refreshed: number;
    failed: number;
    /** Items left out because warframe.market asked to slow down. */
    skipped: number;
}
