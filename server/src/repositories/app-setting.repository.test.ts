import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createDatabaseClient, db } from "../config/database.js";
import { env } from "../config/env.js";
import { createAppSettingRepository } from "./app-setting.repository.js";

const repository = createAppSettingRepository(db);
const cooldownSchema = z.object({ minutes: z.number().int().positive() });

afterAll(async () => {
    await db.$disconnect();
});

describe("database migrations", () => {
    it("created the app_settings table", async () => {
        const tables = await db.$queryRaw<{ name: string }[]>`
            SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'app_settings'
        `;

        expect(tables).toHaveLength(1);
    });

    it("recorded the applied migration", async () => {
        const migrations = await db.$queryRaw<{ migration_name: string }[]>`
            SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL
        `;

        expect(migrations.map((row) => row.migration_name)).toEqual(
            expect.arrayContaining([expect.stringMatching(/_init$/)])
        );
    });
});

describe("AppSettingRepository", () => {
    it("stores and reads a validated JSON value", async () => {
        await repository.set("sync.refresh-cooldown", { minutes: 15 });

        await expect(
            repository.get("sync.refresh-cooldown", cooldownSchema)
        ).resolves.toEqual({ minutes: 15 });
    });

    it("updates an existing value and its updatedAt timestamp", async () => {
        await repository.set("test.update", { minutes: 1 });
        const before = await db.appSetting.findUniqueOrThrow({ where: { key: "test.update" } });

        await new Promise((resolve) => setTimeout(resolve, 10));
        await repository.set("test.update", { minutes: 2 });
        const after = await db.appSetting.findUniqueOrThrow({ where: { key: "test.update" } });

        expect(JSON.parse(after.value)).toEqual({ minutes: 2 });
        expect(after.createdAt.getTime()).toBe(before.createdAt.getTime());
        expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
    });

    it("persists data across separate database connections", async () => {
        await repository.set("test.persist", { minutes: 30 });

        const secondClient = createDatabaseClient(env.DATABASE_URL);

        try {
            await expect(
                createAppSettingRepository(secondClient).get("test.persist", cooldownSchema)
            ).resolves.toEqual({ minutes: 30 });
        } finally {
            await secondClient.$disconnect();
        }
    });

    it("returns null for a missing key", async () => {
        await expect(repository.get("test.missing", cooldownSchema)).resolves.toBeNull();
    });

    it("returns null when the stored value no longer matches the schema", async () => {
        await repository.set("test.invalid", { minutes: "soon" });

        await expect(repository.get("test.invalid", cooldownSchema)).resolves.toBeNull();
    });

    it("returns null for corrupt JSON instead of throwing", async () => {
        await db.appSetting.create({ data: { key: "test.corrupt", value: "{not json" } });

        await expect(repository.get("test.corrupt", cooldownSchema)).resolves.toBeNull();
    });

    it("rejects invalid keys before touching the database", async () => {
        await expect(repository.set("Not A Key", 1)).rejects.toThrow();
        await expect(repository.get("../etc", cooldownSchema)).rejects.toThrow();
    });

    it("deletes values and reports whether anything was removed", async () => {
        await repository.set("test.delete", true);

        await expect(repository.delete("test.delete")).resolves.toBe(true);
        await expect(repository.delete("test.delete")).resolves.toBe(false);
    });

    it("enforces the primary key on duplicate inserts", async () => {
        await db.appSetting.create({ data: { key: "test.unique", value: "1" } });

        await expect(
            db.appSetting.create({ data: { key: "test.unique", value: "2" } })
        ).rejects.toThrow();
    });
});
