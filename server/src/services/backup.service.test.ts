import type { BackupDocument } from "@origin-companion/shared";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { SAMPLE_ACCOUNT_ID, sampleProfileJson } from "../test/fixtures/profile.js";
import { createTestDependencies } from "../test/test-dependencies.js";

/** Synthetic backup; keys and values are illustrative. */
const BACKUP: BackupDocument = {
    format: "origin-companion-backup",
    version: 1,
    exportedAt: "2026-12-24T12:00:00.000Z",
    preferences: {
        sync: { syncOnLaunch: false, cooldownMinutes: 240 },
        planner: { goals: ["mastery", "story"], hideSpoilers: false },
        market: { platform: "pc", crossplay: false },
    },
    manualProgress: [
        { kind: "item", key: "/Lotus/Sample/Item", status: "mastered" },
        { kind: "quest", key: "/Lotus/Sample/Quest", status: "in-progress" },
    ],
    watchlist: [{ slug: "sample_mod", rank: 10, subtype: null, targetPrice: 25 }],
    inventory: [{ uniqueName: "/Lotus/Sample/Ferrite", quantity: 1200 }],
    craftTargets: [
        { uniqueName: "/Lotus/Sample/Second", count: 2 },
        { uniqueName: "/Lotus/Sample/First", count: 1 },
    ],
};

function setup() {
    const deps = createTestDependencies({ now: () => new Date("2026-12-24T15:00:00.000Z") });
    return { app: createApp(deps), deps };
}

const restore = (app: ReturnType<typeof createApp>, body: string) =>
    request(app).post("/api/backup/restore").set("Content-Type", "text/plain").send(body);

beforeEach(async () => {
    await db.manualProgress.deleteMany();
    await db.marketWatch.deleteMany();
    await db.inventoryItem.deleteMany();
    await db.craftTarget.deleteMany();
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("backup", () => {
    it("exports only what you entered, never the account", async () => {
        const { app, deps } = setup();
        await deps.accountService.importDocument(sampleProfileJson({ masteryRank: 8 }));

        const response = await request(app).get("/api/backup").expect(200);
        expect(response.headers["cache-control"]).toBe("no-store");
        expect(response.body.data).toMatchObject({
            format: "origin-companion-backup",
            version: 1,
            preferences: { sync: null, planner: null, market: null },
            manualProgress: [],
            watchlist: [],
            inventory: [],
            craftTargets: [],
        });
        expect(JSON.stringify(response.body)).not.toContain(SAMPLE_ACCOUNT_ID);
    });

    it("restores a backup, replacing the same kinds of data, and exports it again unchanged", async () => {
        const { app } = setup();
        await request(app).put("/api/planner/preferences").send({ goals: ["combat"], hideSpoilers: true }).expect(200);
        await db.inventoryItem.create({ data: { uniqueName: "/Lotus/Sample/Old", quantity: 5 } });

        const result = (await restore(app, JSON.stringify(BACKUP)).expect(200)).body.data;
        expect(result).toEqual({ preferences: 3, manualProgress: 2, watchlist: 1, inventory: 1, craftTargets: 2 });

        const exported = (await request(app).get("/api/backup").expect(200)).body.data as BackupDocument;
        expect({ ...exported, exportedAt: BACKUP.exportedAt }).toEqual(BACKUP);
        expect((await request(app).get("/api/planner/preferences")).body.data).toEqual(BACKUP.preferences.planner);
        expect((await request(app).get("/api/account")).body.data.preferences).toEqual(BACKUP.preferences.sync);

        // A preference missing from the backup goes back to its default.
        await restore(app, JSON.stringify({ ...BACKUP, preferences: { ...BACKUP.preferences, planner: null } })).expect(200);
        expect((await request(app).get("/api/planner/preferences")).body.data).toEqual({ goals: [], hideSpoilers: true });
    });

    it("refuses files that are not valid backups and changes nothing", async () => {
        const { app } = setup();
        await restore(app, JSON.stringify(BACKUP)).expect(200);

        expect((await restore(app, "{not json").expect(400)).body.message).toMatch(/not valid JSON/);
        expect((await restore(app, JSON.stringify({ hello: "world" })).expect(400)).body.message).toMatch(/not an Origin Companion backup/);
        await restore(app, JSON.stringify({ ...BACKUP, version: 2 })).expect(400);

        const invalid = { ...BACKUP, manualProgress: [{ kind: "item", key: "/Lotus/Sample/Other", status: "complete" }], inventory: [] };
        const response = await restore(app, JSON.stringify(invalid)).expect(400);
        expect(response.body.message).toMatch(/Nothing was changed/);
        expect(response.body.errors.length).toBeGreaterThan(0);

        await restore(app, JSON.stringify({ ...BACKUP, inventory: [BACKUP.inventory[0], BACKUP.inventory[0]] })).expect(400);
        await restore(app, JSON.stringify({ ...BACKUP, craftTargets: Array.from({ length: 26 }, (_, i) => ({ uniqueName: `/T/${i}`, count: 1 })) })).expect(400);
        await restore(app, JSON.stringify({ ...BACKUP, accountId: "x" })).expect(400);
        await request(app).post("/api/backup/restore").send(BACKUP).expect(400);

        const exported = (await request(app).get("/api/backup")).body.data as BackupDocument;
        expect({ ...exported, exportedAt: BACKUP.exportedAt }).toEqual(BACKUP);
    });
});
