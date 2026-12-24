/**
 * Progression tracking: mastery, Star Chart and quests, combining profile
 * evidence, game data and manual corrections.
 */
import type { Evidence } from "./account.js";

/** Kinds of manual progress a player can record. */
export type ManualProgressKind = "item" | "node" | "node-steel-path" | "quest" | "objective";

export type ManualItemStatus = "mastered" | "not-mastered";
export type ManualNodeStatus = "complete" | "incomplete";
export type QuestStatus = "not-started" | "in-progress" | "complete";

export interface ManualProgressEntry {
    kind: ManualProgressKind;
    key: string;
    status: string;
    updatedAt: string;
}

export interface ManualProgressUpdate {
    kind: ManualProgressKind;
    key: string;
    /** New status, or null to remove the manual entry and fall back to evidence. */
    status: string | null;
}

/** Whether the inputs a progression view needs are present. */
export interface ProgressionSources {
    profileConnected: boolean;
    /** When the profile data was last confirmed. */
    profileConfirmedAt: string | null;
    gameDataAvailable: boolean;
    gameDataFetchedAt: string | null;
}

export type MasteryStatus = "mastered" | "in-progress" | "not-recorded";

export interface MasteryItem {
    uniqueName: string;
    name: string;
    category: string;
    type: string | null;
    detail: string | null;
    isPrime: boolean;
    vaulted: boolean | null;
    masteryReq: number | null;
    maxRank: number;
    /** 100 for weapons, 200 for Warframes, companions and vehicles. */
    pointsPerRank: number;
    /** Recorded affinity; null when the profile has no record. */
    xp: number | null;
    /** Rank derived from affinity, never above the verified rank. */
    rank: number | null;
    /** Highest rank the affinity formula is verified for (30); ranks above need manual confirmation. */
    rankVerifiedUpTo: number;
    status: MasteryStatus;
    /** confirmed: profile XP; manual: your correction; unknown: no record. */
    evidence: Evidence;
    manual: ManualItemStatus | null;
    /** Mastery points this item has given, from the effective rank. */
    points: number;
    maxPoints: number;
}

export interface MasteryCategorySummary {
    category: string;
    total: number;
    mastered: number;
    inProgress: number;
}

export interface MasteryRankProgress {
    current: number;
    /** e.g. "MR 18" or "Legendary 2". */
    currentLabel: string;
    nextLabel: string;
    currentThreshold: number;
    nextThreshold: number;
}

export interface MasteryView {
    sources: ProgressionSources;
    totals: { items: number; mastered: number; inProgress: number; notRecorded: number };
    categories: MasteryCategorySummary[];
    points: {
        /** Points from the tracked masterable items (an estimate; see notes). */
        equipment: number;
        equipmentMax: number;
        /** 1,500 per intrinsic rank, when the profile lists intrinsics. */
        intrinsics: number | null;
        /** 1,000 per completed junction (base tier only), when missions are listed. */
        junctions: number | null;
    };
    rank: MasteryRankProgress | null;
    /** Items with XP in the profile that are not in the masterable list (amps, modular parts, unknown items). */
    untrackedXpItems: number;
    items: MasteryItem[];
}

export type NodeStatus = "complete" | "not-recorded";

export interface NodeProgress {
    status: NodeStatus;
    completes: number | null;
    evidence: Evidence;
    manual: ManualNodeStatus | null;
}

export interface StarChartNode {
    tag: string;
    name: string;
    missionType: string | null;
    faction: string | null;
    enemyLevel: string | null;
    masteryReq: number | null;
    normal: NodeProgress;
    steelPath: NodeProgress;
}

export interface StarChartRegion {
    name: string;
    nodes: StarChartNode[];
    normal: { complete: number; total: number };
    steelPath: { complete: number; total: number };
}

export interface JunctionRecord {
    tag: string;
    label: string;
}

export interface OtherMissionGroup {
    /** e.g. "Railjack", "Dark Sector" or "Other". */
    label: string;
    completed: number;
}

export interface StarChartView {
    sources: ProgressionSources;
    regions: StarChartRegion[];
    totals: { nodes: number; normal: number; steelPath: number };
    junctions: { normal: JunctionRecord[]; steelPath: JunctionRecord[]; knownTotal: number };
    /** Recorded mission tags outside the Star Chart regions, grouped. */
    otherMissions: OtherMissionGroup[];
    /** Recorded tags that match no known node. */
    unmappedTags: number;
    /** Tier values other than base and 1 found in the profile (kept, not interpreted). */
    unexpectedTiers: number[];
}

export interface QuestEntry {
    uniqueName: string;
    name: string;
    /** May contain story spoilers; the client hides it until asked. */
    description: string | null;
    status: QuestStatus | null;
    updatedAt: string | null;
}

export interface QuestLogView {
    sources: ProgressionSources;
    quests: QuestEntry[];
    totals: { quests: number; complete: number; inProgress: number; untracked: number };
}
