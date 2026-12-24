import type { SyncPreferences } from "./account.js";
import type { MarketPreferences } from "./market.js";
import type { PlannerPreferences } from "./planner.js";
import type { ManualProgressKind } from "./progression.js";

/**
 * What you entered yourself, as a portable file. It holds no account ID, profile snapshot or
 * downloaded data: reconnect the account and download game data again after a restore.
 */
export interface BackupDocument {
    format: "origin-companion-backup";
    version: 1;
    exportedAt: string;
    preferences: {
        sync: SyncPreferences | null;
        planner: PlannerPreferences | null;
        market: MarketPreferences | null;
    };
    manualProgress: Array<{ kind: ManualProgressKind; key: string; status: string }>;
    watchlist: Array<{ slug: string; rank: number | null; subtype: string | null; targetPrice: number | null }>;
    inventory: Array<{ uniqueName: string; quantity: number }>;
    craftTargets: Array<{ uniqueName: string; count: number }>;
}

/** How many entries of each kind a restore wrote; everything of that kind was replaced. */
export interface BackupRestoreResult {
    preferences: number;
    manualProgress: number;
    watchlist: number;
    inventory: number;
    craftTargets: number;
}
