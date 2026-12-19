import type { ManualProgressKind } from "@origin-companion/shared";

import { db, type DatabaseClient } from "../config/database.js";

export interface ManualProgressRow {
    kind: string;
    key: string;
    status: string;
    updatedAt: Date;
}

export interface ManualProgressRepository {
    list(kinds?: ManualProgressKind[]): Promise<ManualProgressRow[]>;
    set(kind: ManualProgressKind, key: string, status: string): Promise<ManualProgressRow>;
    /** Returns true when an entry was removed. */
    remove(kind: ManualProgressKind, key: string): Promise<boolean>;
    /** Removes every entry; returns how many were removed. */
    clear(): Promise<number>;
}

export function createManualProgressRepository(client: DatabaseClient = db): ManualProgressRepository {
    return {
        list(kinds) {
            return client.manualProgress.findMany({
                where: kinds ? { kind: { in: kinds } } : {},
                select: { kind: true, key: true, status: true, updatedAt: true },
                orderBy: [{ kind: "asc" }, { key: "asc" }],
            });
        },

        set(kind, key, status) {
            return client.manualProgress.upsert({
                where: { kind_key: { kind, key } },
                create: { kind, key, status },
                update: { status },
                select: { kind: true, key: true, status: true, updatedAt: true },
            });
        },

        async remove(kind, key) {
            const result = await client.manualProgress.deleteMany({ where: { kind, key } });
            return result.count > 0;
        },

        async clear() {
            const result = await client.manualProgress.deleteMany();
            return result.count;
        },
    };
}
