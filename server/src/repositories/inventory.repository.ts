import { db, type DatabaseClient } from "../config/database.js";
import type { CraftTarget, InventoryItem } from "../generated/prisma/client.js";

export type { CraftTarget, InventoryItem };

export interface InventoryRepository {
    listItems(): Promise<InventoryItem[]>;
    countItems(): Promise<number>;
    /** Sets the quantity; 0 removes the entry. Returns the stored entry, or null when removed. */
    setItem(uniqueName: string, quantity: number): Promise<InventoryItem | null>;
    listTargets(): Promise<CraftTarget[]>;
    countTargets(): Promise<number>;
    setTarget(uniqueName: string, count: number): Promise<CraftTarget | null>;
}

export function createInventoryRepository(client: DatabaseClient = db): InventoryRepository {
    return {
        listItems: () => client.inventoryItem.findMany({ orderBy: { updatedAt: "desc" } }),
        countItems: () => client.inventoryItem.count(),
        async setItem(uniqueName, quantity) {
            if (quantity <= 0) {
                await client.inventoryItem.deleteMany({ where: { uniqueName } });
                return null;
            }
            return client.inventoryItem.upsert({ where: { uniqueName }, create: { uniqueName, quantity }, update: { quantity } });
        },
        listTargets: () => client.craftTarget.findMany({ orderBy: { createdAt: "asc" } }),
        countTargets: () => client.craftTarget.count(),
        async setTarget(uniqueName, count) {
            if (count <= 0) {
                await client.craftTarget.deleteMany({ where: { uniqueName } });
                return null;
            }
            return client.craftTarget.upsert({ where: { uniqueName }, create: { uniqueName, count }, update: { count } });
        },
    };
}
