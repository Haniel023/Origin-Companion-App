import type {
    ManualItemStatus,
    MasteryCategorySummary,
    MasteryItem,
    MasteryRankProgress,
    MasteryView,
    NormalizedProfile,
    ProgressionSources,
} from "@origin-companion/shared";

/**
 * Mastery rules as documented by the Warframe Wiki (Mastery Rank and
 * Affinity pages, checked 2026-12-19):
 * - 200 mastery points per rank for Warframes, companions, Archwings,
 *   K-Drives and Necramechs; 100 per rank for weapons, Zaw strikes and
 *   Kitgun chambers.
 * - Cumulative affinity for rank N: 1,000 × N² (200-point classes) or
 *   500 × N² (100-point classes). Verified up to rank 30 only; the curve
 *   for ranks 31–40 is not derived here.
 * - Mastery Rank N needs 2,500 × N² total points up to MR 30, then
 *   147,500 more per Legendary rank.
 */
export const VERIFIED_RANK_LIMIT = 30;
export const INTRINSIC_RANK_POINTS = 1_500;
export const JUNCTION_POINTS = 1_000;
const HEAVY_CATEGORIES = new Set(["Warframes", "Archwing", "Sentinels", "Pets"]);
const HEAVY_TYPES = new Set(["K-Drive Component", "Necramech"]);

/** Masterable game item fields the mastery view needs. */
export interface MasterableItem {
    uniqueName: string;
    name: string;
    category: string;
    type: string | null;
    detail: string | null;
    isPrime: boolean;
    vaulted: boolean | null;
    masteryReq: number | null;
    maxLevelCap: number | null;
    excludeFromCodex: boolean;
}

export function masteryClass(category: string, type: string | null): { pointsPerRank: number; affinityBase: number } {
    const heavy = HEAVY_CATEGORIES.has(category) || (type !== null && HEAVY_TYPES.has(type));
    return heavy ? { pointsPerRank: 200, affinityBase: 1_000 } : { pointsPerRank: 100, affinityBase: 500 };
}

/** Necramechs rank to 40 although the item data does not state a level cap for them. */
export function itemMaxRank(item: Pick<MasterableItem, "maxLevelCap" | "type">): number {
    return item.maxLevelCap ?? (item.type === "Necramech" ? 40 : VERIFIED_RANK_LIMIT);
}

/** Highest whole rank the affinity reaches (integer arithmetic, no float drift at thresholds). */
export function rankFromAffinity(xp: number, affinityBase: number): number {
    if (!Number.isFinite(xp) || xp <= 0) return 0;
    let rank = Math.floor(Math.sqrt(xp / affinityBase));
    while (affinityBase * (rank + 1) ** 2 <= xp) rank += 1;
    while (rank > 0 && affinityBase * rank ** 2 > xp) rank -= 1;
    return rank;
}

export function masteryRankThreshold(rank: number): number {
    return rank <= 30 ? 2_500 * rank ** 2 : 2_250_000 + 147_500 * (rank - 30);
}

export function masteryRankLabel(rank: number): string {
    return rank <= 30 ? `MR ${rank}` : `Legendary ${rank - 30}`;
}

export function masteryRankProgress(rank: number | null): MasteryRankProgress | null {
    if (rank === null || rank < 0) return null;
    return {
        current: rank,
        currentLabel: masteryRankLabel(rank),
        nextLabel: masteryRankLabel(rank + 1),
        currentThreshold: masteryRankThreshold(rank),
        nextThreshold: masteryRankThreshold(rank + 1),
    };
}

export function toMasteryItem(item: MasterableItem, xp: number | null, manual: ManualItemStatus | null): MasteryItem {
    const { pointsPerRank, affinityBase } = masteryClass(item.category, item.type);
    const maxRank = itemMaxRank(item);
    const verified = Math.min(maxRank, VERIFIED_RANK_LIMIT);
    const rank = xp === null ? null : Math.min(rankFromAffinity(xp, affinityBase), verified);

    let status: MasteryItem["status"];
    let effectiveRank = rank ?? 0;

    if (manual === "mastered") {
        status = "mastered";
        effectiveRank = maxRank;
    } else if (manual === "not-mastered") {
        status = xp !== null && xp > 0 ? "in-progress" : "not-recorded";
        effectiveRank = Math.min(effectiveRank, maxRank - 1);
    } else if (rank === null) {
        status = "not-recorded";
    } else {
        status = rank >= maxRank ? "mastered" : xp !== null && xp > 0 ? "in-progress" : "not-recorded";
    }

    return {
        uniqueName: item.uniqueName,
        name: item.name,
        category: item.category,
        type: item.type,
        detail: item.detail,
        isPrime: item.isPrime,
        vaulted: item.vaulted,
        masteryReq: item.masteryReq,
        maxRank,
        pointsPerRank,
        xp,
        rank,
        rankVerifiedUpTo: verified,
        status,
        evidence: manual ? "manual" : rank === null ? "unknown" : "confirmed",
        manual,
        points: effectiveRank * pointsPerRank,
        maxPoints: maxRank * pointsPerRank,
    };
}

export interface MasteryInput {
    sources: ProgressionSources;
    masterable: MasterableItem[];
    profile: NormalizedProfile | null;
    manual: Map<string, ManualItemStatus>;
}

export function buildMasteryView({ sources, masterable, profile, manual }: MasteryInput): MasteryView {
    const xpByItem = new Map<string, number>();
    if (profile?.masteryXp.available) {
        for (const entry of profile.masteryXp.items) xpByItem.set(entry.itemType, entry.xp);
    }

    const tracked = masterable.filter((item) => !item.excludeFromCodex);
    const items = tracked
        .map((item) => toMasteryItem(item, xpByItem.get(item.uniqueName) ?? null, manual.get(item.uniqueName) ?? null))
        .sort((a, b) => a.name.localeCompare(b.name) || a.uniqueName.localeCompare(b.uniqueName));

    const categories = new Map<string, MasteryCategorySummary>();
    for (const item of items) {
        const summary = categories.get(item.category) ?? { category: item.category, total: 0, mastered: 0, inProgress: 0 };
        summary.total += 1;
        if (item.status === "mastered") summary.mastered += 1;
        if (item.status === "in-progress") summary.inProgress += 1;
        categories.set(item.category, summary);
    }

    const trackedIds = new Set(tracked.map((item) => item.uniqueName));
    const count = (status: MasteryItem["status"]) => items.filter((item) => item.status === status).length;

    return {
        sources,
        totals: {
            items: items.length,
            mastered: count("mastered"),
            inProgress: count("in-progress"),
            notRecorded: count("not-recorded"),
        },
        categories: [...categories.values()].sort((a, b) => b.total - a.total || a.category.localeCompare(b.category)),
        points: {
            equipment: items.reduce((sum, item) => sum + item.points, 0),
            equipmentMax: items.reduce((sum, item) => sum + item.maxPoints, 0),
            intrinsics: profile?.intrinsics.available
                ? profile.intrinsics.entries.reduce((sum, entry) => sum + Math.max(0, entry.rank), 0) * INTRINSIC_RANK_POINTS
                : null,
            junctions: profile?.missions.available ? profile.missions.junctionsCompleted * JUNCTION_POINTS : null,
        },
        rank: masteryRankProgress(profile?.masteryRank ?? null),
        untrackedXpItems: [...xpByItem.keys()].filter((id) => !trackedIds.has(id)).length,
        items,
    };
}
