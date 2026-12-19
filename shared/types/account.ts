import type { NameSource, ProfileMetadataCoverage } from "./codex.js";

/**
 * Account connection, synchronization and normalized profile data.
 *
 * Every value derived from the player's profile states its evidence:
 * a field is `null` when the source did not provide it (unknown), which is
 * different from zero or "not done".
 */

/** How the account's data reached Origin Companion. */
export type ProfileSourceKind = "live" | "import";

/** Outcome of the most recent synchronization attempt. */
export type SyncStatus = "never" | "ok" | "failed" | "throttled";

/** Why a synchronization attempt failed. Safe to show; contains no upstream details. */
export type SyncErrorCode =
    | "not_found"
    | "throttled"
    | "timeout"
    | "unavailable"
    | "invalid_response"
    | "too_large"
    | "disabled";

export interface SyncPreferences {
    /** Synchronize when the app opens, if the cooldown has passed. */
    syncOnLaunch: boolean;
    /** Minimum minutes between live synchronizations. */
    cooldownMinutes: number;
}

export interface ConnectedAccount {
    /** First and last characters only, e.g. "0123…4567"; null for imports without an ID. */
    accountIdMasked: string | null;
    displayName: string | null;
    masteryRank: number | null;
    connectedVia: ProfileSourceKind;
    connectedAt: string;
}

export interface SyncState {
    status: SyncStatus;
    errorCode: SyncErrorCode | null;
    lastAttemptAt: string | null;
    lastSuccessAt: string | null;
    /** Earliest time a live synchronization will be attempted; null when allowed now. */
    nextAllowedAt: string | null;
    /** True when a live synchronization is possible at all (account ID known, live sync enabled). */
    liveSyncAvailable: boolean;
    /** True when the data is old or the last attempt failed. */
    stale: boolean;
    latestSnapshot: SnapshotSummary | null;
}

export interface AccountState {
    connected: boolean;
    account: ConnectedAccount | null;
    sync: SyncState;
    preferences: SyncPreferences;
}

export type SyncTrigger = "launch" | "manual";

export type SyncOutcome =
    | "synced"
    | "unchanged"
    | "cooldown"
    | "unavailable"
    | "failed";

export interface SyncResult {
    outcome: SyncOutcome;
    /** Plain-language explanation of the outcome. */
    message: string;
    state: AccountState;
}

export interface SnapshotSummary {
    id: string;
    source: ProfileSourceKind;
    /** When this content was first stored. */
    capturedAt: string;
    /** Last time a synchronization returned identical content. */
    lastConfirmedAt: string;
    displayName: string | null;
    masteryRank: number | null;
}

/** Evidence strength, as defined in the project specification. */
export type Evidence = "confirmed" | "inferred" | "manual" | "unknown";

/** Item family inferred from the item's internal identifier path. */
export type ItemFamily =
    | "warframe"
    | "archwing"
    | "necramech"
    | "companion"
    | "weapon"
    | "other";

export interface ProfileItemXp {
    /** Internal identifier, e.g. "/Lotus/Powersuits/Excalibur/Excalibur". */
    itemType: string;
    /** Official name from game metadata, or a readable fallback derived from the identifier. */
    name: string;
    nameSource: NameSource;
    family: ItemFamily;
    xp: number;
    /** Highest rank from game metadata (30 or 40); null when unknown. */
    maxRank: number | null;
}

export interface ItemFamilySummary {
    family: ItemFamily;
    count: number;
    totalXp: number;
}

export interface MissionTierSummary {
    /** Raw `Tier` value from the profile; null for entries without one. */
    tier: number | null;
    /** Distinct mission tags with at least one completion. */
    completedTags: number;
    /** Distinct mission tags recorded, including those with zero completions. */
    recordedTags: number;
}

export interface MissionRecord {
    /** Raw mission tag, e.g. "SolNode27" or "EarthToVenusJunction". */
    tag: string;
    /** Raw `Tier` value; null for entries without one. */
    tier: number | null;
    /** Completion count; null when the profile omits it. */
    completes: number | null;
}

export interface ProfileSyndicate {
    tag: string;
    name: string;
    /** True when the name comes from a curated mapping or game reference data rather than the raw tag. */
    nameVerified: boolean;
    standing: number | null;
    /** Raw rank value; negative values mean opposed ranks. */
    rank: number | null;
}

export type IntrinsicTree = "railjack" | "drifter";

export interface ProfileIntrinsic {
    key: string;
    tree: IntrinsicTree;
    label: string;
    rank: number;
}

export interface NormalizedProfile {
    displayName: string | null;
    masteryRank: number | null;
    stats: {
        missionsCompleted: number | null;
        missionsFailed: number | null;
        missionsQuit: number | null;
        missionsInterrupted: number | null;
        timePlayedSec: number | null;
        deaths: number | null;
    };
    /**
     * Items with recorded mastery XP. This is historical evidence of use,
     * not proof of current ownership.
     */
    masteryXp: {
        available: boolean;
        itemCount: number;
        totalXp: number;
        families: ItemFamilySummary[];
        topItems: ProfileItemXp[];
        /** Every item with recorded XP, highest XP first. */
        items: ProfileItemXp[];
    };
    missions: {
        available: boolean;
        tiers: MissionTierSummary[];
        junctionsCompleted: number;
        /** One entry per tag and tier, sorted by tier then tag. */
        entries: MissionRecord[];
    };
    syndicates: { available: boolean; entries: ProfileSyndicate[] };
    intrinsics: { available: boolean; entries: ProfileIntrinsic[] };
    /** Problems found while reading the profile (skipped entries, unexpected shapes). */
    warnings: string[];
}

export interface ProfileView {
    profile: NormalizedProfile;
    snapshot: SnapshotSummary;
    stale: boolean;
    /** How much of the profile could be matched to local game metadata. */
    metadata: ProfileMetadataCoverage;
}

export type ImportOutcome = "created" | "added" | "unchanged";

export interface ImportResult {
    outcome: ImportOutcome;
    message: string;
    state: AccountState;
}
