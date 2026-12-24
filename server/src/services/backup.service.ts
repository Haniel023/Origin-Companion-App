import type { BackupDocument, BackupRestoreResult } from "@origin-companion/shared";
import { z } from "zod";

import { toValidationIssues } from "../middleware/error-handler.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import type { BackupRepository } from "../repositories/backup.repository.js";
import { badRequest } from "../utils/http-error.js";
import { SYNC_PREFERENCES_KEY, syncPreferencesSchema } from "./account.service.js";
import { CRAFT_TARGET_LIMIT, INVENTORY_LIMIT } from "./inventory.service.js";
import { MARKET_PREFERENCES_KEY, marketPreferencesSchema, WATCH_LIMIT } from "./market.service.js";
import { PLANNER_PREFERENCES_KEY, plannerPreferencesSchema } from "./planner.service.js";
import { MANUAL_STATUSES } from "./progression.service.js";

export const BACKUP_FORMAT = "origin-companion-backup";
export const MANUAL_PROGRESS_BACKUP_LIMIT = 10_000;
const MAX_REPORTED_ISSUES = 10;

const key = z.string().trim().min(1).max(300);
const uniqueName = z.string().trim().min(1).max(300);
const slugPart = (max: number) => z.string().regex(new RegExp(`^[a-z0-9_]{1,${max}}$`));

const manualEntry = z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("item"), key, status: z.enum(MANUAL_STATUSES.item) }),
    z.strictObject({ kind: z.literal("node"), key, status: z.enum(MANUAL_STATUSES.node) }),
    z.strictObject({ kind: z.literal("node-steel-path"), key, status: z.enum(MANUAL_STATUSES["node-steel-path"]) }),
    z.strictObject({ kind: z.literal("quest"), key, status: z.enum(MANUAL_STATUSES.quest) }),
    z.strictObject({ kind: z.literal("objective"), key, status: z.enum(MANUAL_STATUSES.objective) }),
]);

function unique<T>(label: string, identify: (entry: T) => string) {
    return (entries: T[], ctx: z.RefinementCtx) => {
        const seen = new Set<string>();
        for (const entry of entries) {
            const id = identify(entry);
            if (seen.has(id)) {
                ctx.addIssue({ code: "custom", message: `${label} lists "${id}" more than once` });
                return;
            }
            seen.add(id);
        }
    };
}

/** The same rules the app applies when you enter each value yourself. */
export const backupSchema = z.strictObject({
    format: z.literal(BACKUP_FORMAT),
    version: z.literal(1),
    exportedAt: z.string().max(40),
    preferences: z.strictObject({
        sync: syncPreferencesSchema.nullable(),
        planner: plannerPreferencesSchema.nullable(),
        market: marketPreferencesSchema.nullable(),
    }),
    manualProgress: z
        .array(manualEntry)
        .max(MANUAL_PROGRESS_BACKUP_LIMIT)
        .superRefine(unique("Manual progress", (entry) => `${entry.kind}:${entry.key}`)),
    watchlist: z
        .array(
            z.strictObject({
                slug: slugPart(200),
                rank: z.number().int().min(0).max(100).nullable(),
                subtype: slugPart(40).nullable(),
                targetPrice: z.number().int().min(1).max(100_000).nullable(),
            })
        )
        .max(WATCH_LIMIT)
        .superRefine(unique("The watchlist", (entry) => entry.slug)),
    inventory: z
        .array(z.strictObject({ uniqueName, quantity: z.number().int().min(1).max(10_000_000) }))
        .max(INVENTORY_LIMIT)
        .superRefine(unique("The inventory", (entry) => entry.uniqueName)),
    craftTargets: z
        .array(z.strictObject({ uniqueName, count: z.number().int().min(1).max(99) }))
        .max(CRAFT_TARGET_LIMIT)
        .superRefine(unique("The crafting plan", (entry) => entry.uniqueName)),
});

export interface BackupServiceDeps {
    repository: BackupRepository;
    settings: AppSettingRepository;
    now?: () => Date;
}

export interface BackupService {
    /** Everything you entered yourself; no account ID, snapshots or downloaded data. */
    exportBackup(): Promise<BackupDocument>;
    /** Validates a backup file and replaces the same kinds of data with its contents. */
    restoreBackup(text: string): Promise<BackupRestoreResult>;
}

export function createBackupService(deps: BackupServiceDeps): BackupService {
    const { repository, settings, now = () => new Date() } = deps;

    return {
        async exportBackup() {
            const [rows, sync, planner, market] = await Promise.all([
                repository.readRows(),
                settings.get(SYNC_PREFERENCES_KEY, syncPreferencesSchema),
                settings.get(PLANNER_PREFERENCES_KEY, plannerPreferencesSchema),
                settings.get(MARKET_PREFERENCES_KEY, marketPreferencesSchema),
            ]);
            return {
                format: BACKUP_FORMAT,
                version: 1,
                exportedAt: now().toISOString(),
                preferences: { sync, planner, market },
                ...rows,
            };
        },

        async restoreBackup(text) {
            let parsed: unknown;
            try {
                parsed = JSON.parse(text.replace(/^﻿/, ""));
            } catch {
                throw badRequest("That file is not a backup: it is not valid JSON.");
            }
            if (typeof parsed !== "object" || parsed === null || (parsed as { format?: unknown }).format !== BACKUP_FORMAT) {
                throw badRequest("That file is not an Origin Companion backup.");
            }
            const result = backupSchema.safeParse(parsed);
            if (!result.success) {
                throw badRequest("The backup could not be restored: some entries are invalid. Nothing was changed.", toValidationIssues(result.error).slice(0, MAX_REPORTED_ISSUES));
            }
            const backup = result.data;
            await repository.replaceAll(
                {
                    manualProgress: backup.manualProgress,
                    watchlist: backup.watchlist,
                    inventory: backup.inventory,
                    craftTargets: backup.craftTargets,
                },
                {
                    [SYNC_PREFERENCES_KEY]: backup.preferences.sync,
                    [PLANNER_PREFERENCES_KEY]: backup.preferences.planner,
                    [MARKET_PREFERENCES_KEY]: backup.preferences.market,
                }
            );
            return {
                preferences: Object.values(backup.preferences).filter((value) => value !== null).length,
                manualProgress: backup.manualProgress.length,
                watchlist: backup.watchlist.length,
                inventory: backup.inventory.length,
                craftTargets: backup.craftTargets.length,
            };
        },
    };
}
