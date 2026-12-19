import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createGameItemRepository } from "../repositories/game-item.repository.js";
import { createManualProgressRepository } from "../repositories/manual-progress.repository.js";
import { createProfileRepository } from "../repositories/profile.repository.js";
import { sampleProfileJson } from "../test/fixtures/profile.js";
import { fixtureDataset } from "../test/fixtures/wfcd.js";
import { createAccountService } from "./account.service.js";
import { createGameDataService } from "./game-data.service.js";
import { createProgressionService } from "./progression.service.js";

const QUEST = "/Lotus/Types/Keys/SampleQuest/SampleQuestKeyChain";

/** The shared fixture plus a second node and a quest. */
function progressionDataset() {
    const base = fixtureDataset();
    return {
        ...base,
        files: [
            ...base.files.map((file) =>
                file.file === "Node"
                    ? {
                          ...file,
                          items: [
                              ...file.items,
                              { uniqueName: "SolNode1", name: "Galatea", category: "Node", systemName: "Neptune" },
                          ],
                      }
                    : file
            ),
            { file: "Quests" as const, items: [{ uniqueName: QUEST, name: "Sample Quest", category: "Quests", description: "Spoilers." }] },
        ],
    };
}

const settings = createAppSettingRepository(db);

function setup() {
    const gameDataService = createGameDataService({
        items: createGameItemRepository(db),
        settings,
        source: { fetchDataset: async () => progressionDataset() },
    });
    const accountService = createAccountService({
        profiles: createProfileRepository(db),
        settings,
        source: null,
        guard: createRequestGuard(settings),
        metadata: gameDataService,
    });
    const app = createApp({
        gameDataService,
        accountService,
        progressionService: createProgressionService({
            account: accountService,
            gameData: gameDataService,
            manual: createManualProgressRepository(db),
        }),
    });
    return { app, gameDataService, accountService };
}

async function withData() {
    const context = setup();
    await context.gameDataService.refresh();
    await context.gameDataService.waitForRefresh();
    await context.accountService.importDocument(sampleProfileJson());
    return context;
}

beforeEach(async () => {
    await db.manualProgress.deleteMany();
    await db.gameReference.deleteMany();
    await db.gameItem.deleteMany();
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("progression views", () => {
    it("explain missing sources instead of failing", async () => {
        const { app } = setup();

        const mastery = await request(app).get("/api/progression/mastery").expect(200);
        expect(mastery.body.data.sources).toEqual({
            profileConnected: false,
            profileConfirmedAt: null,
            gameDataAvailable: false,
            gameDataFetchedAt: null,
        });
        expect(mastery.body.data.items).toEqual([]);

        const chart = await request(app).get("/api/progression/star-chart").expect(200);
        expect(chart.body.data.regions).toEqual([]);
        await request(app).get("/api/progression/quests").expect(200);
    });

    it("combine the profile with game data", async () => {
        const { app } = await withData();

        const mastery = (await request(app).get("/api/progression/mastery").expect(200)).body.data;
        expect(mastery.sources).toMatchObject({ profileConnected: true, gameDataAvailable: true });
        const byName = new Map(mastery.items.map((item: { name: string }) => [item.name, item]));
        expect(byName.get("Excalibur")).toMatchObject({ status: "mastered", rank: 30, evidence: "confirmed" });
        expect(byName.get("Mk1-Braton")).toMatchObject({ status: "mastered", points: 3_000 });
        expect(byName.get("Braton Prime")).toMatchObject({ status: "not-recorded", evidence: "unknown" });

        const chart = (await request(app).get("/api/progression/star-chart").expect(200)).body.data;
        expect(chart.regions.map((region: { name: string }) => region.name)).toEqual(["Earth", "Neptune"]);
        expect(chart.regions[0].nodes[0]).toMatchObject({
            tag: "SolNode27",
            missionType: "Exterminate",
            normal: { status: "complete", completes: 3 },
            steelPath: { status: "complete", completes: 2 },
        });
        expect(chart.junctions.normal).toEqual([{ tag: "EarthToVenusJunction", label: "Earth → Venus" }]);

        const quests = (await request(app).get("/api/progression/quests").expect(200)).body.data;
        expect(quests.quests).toEqual([
            { uniqueName: QUEST, name: "Sample Quest", description: "Spoilers.", status: null, updatedAt: null },
        ]);
    });
});

describe("manual progress", () => {
    it("validates kinds, statuses and keys", async () => {
        const { app } = await withData();

        await request(app).put("/api/progression/manual").send({ kind: "item", key: "/Lotus/Nope", status: "mastered" }).expect(404);
        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "item", key: "SolNode27", status: "mastered" })
            .expect(404);
        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "quest", key: QUEST, status: "mastered" })
            .expect(400);
        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "node", key: "SolNode1", status: "complete", extra: true })
            .expect(400);
    });

    it("overrides evidence, survives a new import and can be cleared", async () => {
        const { app, accountService } = await withData();

        const set = await request(app)
            .put("/api/progression/manual")
            .send({ kind: "item", key: "/Lotus/Weapons/Tenno/Rifle/BratonPrime", status: "mastered" })
            .expect(200);
        expect(set.body.data).toMatchObject({ kind: "item", status: "mastered" });
        await request(app).put("/api/progression/manual").send({ kind: "node-steel-path", key: "SolNode1", status: "complete" }).expect(200);
        await request(app).put("/api/progression/manual").send({ kind: "quest", key: QUEST, status: "in-progress" }).expect(200);

        await accountService.importDocument(sampleProfileJson({ timePlayedSec: 99 }));

        const mastery = (await request(app).get("/api/progression/mastery")).body.data;
        expect(mastery.items.find((item: { name: string }) => item.name === "Braton Prime")).toMatchObject({
            status: "mastered",
            evidence: "manual",
        });
        const chart = (await request(app).get("/api/progression/star-chart")).body.data;
        expect(chart.regions[1].nodes[0].steelPath).toMatchObject({ status: "complete", evidence: "manual" });
        const quests = (await request(app).get("/api/progression/quests")).body.data;
        expect(quests.totals).toMatchObject({ inProgress: 1, untracked: 0 });

        const cleared = await request(app)
            .put("/api/progression/manual")
            .send({ kind: "quest", key: QUEST, status: null })
            .expect(200);
        expect(cleared.body.data).toBeNull();

        expect((await request(app).get("/api/progression/manual")).body.data).toHaveLength(2);
        expect((await request(app).delete("/api/progression/manual").expect(200)).body.data).toEqual({ removed: 2 });
        expect((await request(app).get("/api/progression/manual")).body.data).toEqual([]);
    });

    it("keeps manual progress when the account is disconnected", async () => {
        const { app, accountService } = await withData();
        await request(app).put("/api/progression/manual").send({ kind: "quest", key: QUEST, status: "complete" }).expect(200);

        await accountService.disconnect();

        const quests = (await request(app).get("/api/progression/quests")).body.data;
        expect(quests.sources.profileConnected).toBe(false);
        expect(quests.totals.complete).toBe(1);
    });
});

describe("game data reference tables", () => {
    it("are stored with the items and used for syndicate names and status", async () => {
        const { app, accountService } = await withData();

        const status = (await request(app).get("/api/codex/status")).body.data;
        expect(status.referenceRef).toBe("89abcdef0123456789abcdef0123456789abcdef");
        expect(await db.gameReference.count()).toBe(2);

        const view = await accountService.getProfileView();
        expect(view.profile.missions.entries.length).toBeGreaterThan(0);
    });
});
