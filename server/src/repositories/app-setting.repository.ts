import { z } from "zod";

import { db, type DatabaseClient } from "../config/database.js";

/** Lowercase dotted or dashed keys, e.g. "sync.refresh-cooldown". */
export const settingKeySchema = z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:[.:-][a-z0-9]+)*$/, "Invalid setting key");

export interface AppSettingRepository {
    /** Returns the parsed value, or null when missing or no longer valid. */
    get<T>(key: string, schema: z.ZodType<T>): Promise<T | null>;
    set<T>(key: string, value: T): Promise<void>;
    delete(key: string): Promise<boolean>;
}

export function createAppSettingRepository(
    client: DatabaseClient = db
): AppSettingRepository {
    return {
        async get(key, schema) {
            const row = await client.appSetting.findUnique({
                where: { key: settingKeySchema.parse(key) },
            });

            if (!row) {
                return null;
            }

            let parsed: unknown;

            try {
                parsed = JSON.parse(row.value);
            } catch {
                return null;
            }

            const result = schema.safeParse(parsed);
            return result.success ? result.data : null;
        },

        async set(key, value) {
            const validKey = settingKeySchema.parse(key);
            const json = JSON.stringify(value);

            if (json === undefined) {
                throw new Error("Setting value must be JSON-serializable");
            }

            await client.appSetting.upsert({
                where: { key: validKey },
                create: { key: validKey, value: json },
                update: { value: json },
            });
        },

        async delete(key) {
            const { count } = await client.appSetting.deleteMany({
                where: { key: settingKeySchema.parse(key) },
            });

            return count > 0;
        },
    };
}
