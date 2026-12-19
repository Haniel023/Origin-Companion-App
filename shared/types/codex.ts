/**
 * Game knowledge (Codex) backed by WFCD warframe-items data stored locally.
 */

export interface GameDataFileSummary {
    file: string;
    items: number;
}

export interface GameDataStatus {
    available: boolean;
    itemCount: number;
    /** When the local copy was downloaded. */
    fetchedAt: string | null;
    /** Upstream commit the data was pinned to, or "master" when it could not be resolved. */
    sourceRef: string | null;
    /** When the upstream data last changed, if known. */
    sourceUpdatedAt: string | null;
    /** worldstate-data commit for the reference tables; null when they are not stored yet. */
    referenceRef: string | null;
    /** True when the local copy is older than a week. */
    stale: boolean;
    refreshing: boolean;
    lastError: string | null;
    nextRefreshAllowedAt: string | null;
    categories: Array<{ category: string; count: number }>;
    attribution: string;
}

export interface CodexItemSummary {
    uniqueName: string;
    name: string;
    category: string;
    type: string | null;
    /** Tells same-named entries apart, e.g. "Max rank 3 · Beginner variant" or "For Excalibur". */
    detail: string | null;
    masteryReq: number | null;
    masterable: boolean;
    tradable: boolean;
    isPrime: boolean;
    vaulted: boolean | null;
}

export interface CodexSearchResult {
    items: CodexItemSummary[];
    total: number;
}

export interface CodexDrop {
    location: string;
    /** Percent chance as published in the drop tables (0–100). */
    chance: number | null;
    rarity: string | null;
}

export interface CodexComponent {
    uniqueName: string;
    name: string;
    count: number;
    drops: CodexDrop[];
    totalDrops: number;
}

export interface CodexRelicReward {
    uniqueName: string | null;
    name: string;
    chance: number | null;
    rarity: string | null;
}

export interface CodexStat {
    label: string;
    value: string;
}

export interface CodexItemDetail extends CodexItemSummary {
    description: string | null;
    maxRank: number | null;
    releaseDate: string | null;
    wikiUrl: string | null;
    stats: CodexStat[];
    abilities: Array<{ name: string; description: string | null }>;
    /** Text of the highest rank for mods and Arcanes. */
    maxRankEffects: string[];
    drops: CodexDrop[];
    totalDrops: number;
    components: CodexComponent[];
    relicRewards: CodexRelicReward[];
    usedIn: Array<{ uniqueName: string; name: string }>;
    source: { name: string; ref: string | null; fetchedAt: string | null };
}

/** How a profile item's name was resolved. */
export type NameSource = "metadata" | "identifier";

export interface ProfileMetadataCoverage {
    available: boolean;
    matchedItems: number;
    totalItems: number;
    fetchedAt: string | null;
}
