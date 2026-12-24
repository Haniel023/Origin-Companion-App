import type { BackupDocument, ManualProgressKind } from "@origin-companion/shared";

import { db, type DatabaseClient } from "../config/database.js";

export interface BackupRows {
    manualProgress: BackupDocument["manualProgress"];
    watchlist: BackupDocument["watchlist"];
    inventory: BackupDocument["inventory"];
    craftTargets: BackupDocument["craftTargets"];
}

export interface BackupRepository {
    readRows(): Promise<BackupRows>;
    /**
     * Replaces every manual entry, watch, inventory entry, crafting target and the given settings
     * in one transaction. A setting whose value is null is deleted.
     */
    replaceAll(rows: BackupRows, settings: Record<string, unknown>): Promise<void>;
}

export function createBackupRepository(client: DatabaseClient = db): BackupRepository {
    return {
        async readRows() {
            const [manual, watch, inventory, targets] = await Promise.all([
                client.manualProgress.findMany({ orderBy: [{ kind: "asc" }, { key: "asc" }] }),
                client.marketWatch.findMany({ orderBy: { createdAt: "asc" } }),
                client.inventoryItem.findMany({ orderBy: { uniqueName: "asc" } }),
                client.craftTarget.findMany({ orderBy: { createdAt: "asc" } }),
            ]);
            return {
                manualProgress: manual.map((row) => ({ kind: row.kind as ManualProgressKind, key: row.key, status: row.status })),
                watchlist: watch.map((row) => ({ slug: row.slug, rank: row.rank, subtype: row.subtype, targetPrice: row.targetPrice })),
                inventory: inventory.map((row) => ({ uniqueName: row.uniqueName, quantity: row.quantity })),
                craftTargets: targets.map((row) => ({ uniqueName: row.uniqueName, count: row.count })),
            };
        },

        async replaceAll(rows, settings) {
            await client.$transaction(async (tx) => {
                await tx.manualProgress.deleteMany();
                await tx.marketWatch.deleteMany();
                await tx.inventoryItem.deleteMany();
                await tx.craftTarget.deleteMany();
                if (rows.manualProgress.length > 0) await tx.manualProgress.createMany({ data: rows.manualProgress });
                if (rows.watchlist.length > 0) await tx.marketWatch.createMany({ data: rows.watchlist });
                if (rows.inventory.length > 0) await tx.inventoryItem.createMany({ data: rows.inventory });
                // One at a time, in file order, so the plan keeps its order (createdAt).
                for (const target of rows.craftTargets) await tx.craftTarget.create({ data: target });
                for (const [key, value] of Object.entries(settings)) {
                    if (value === null) {
                        await tx.appSetting.deleteMany({ where: { key } });
                    } else {
                        const json = JSON.stringify(value);
                        await tx.appSetting.upsert({ where: { key }, create: { key, value: json }, update: { value: json } });
                    }
                }
            });
        },
    };
}
