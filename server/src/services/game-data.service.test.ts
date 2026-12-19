import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import { GameDataSourceError, type GameDataSource } from "../integrations/wfcd/wfcd-items-source.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createGameItemRepository } from "../repositories/game-item.repository.js";
import { createManualProgressRepository } from "../repositories/manual-progress.repository.js";
import { createProfileRepository } from "../repositories/profile.repository.js";
import { sampleProfileJson } from "../test/fixtures/profile.js";
import { fixtureDataset } from "../test/fixtures/wfcd.js";
import { HttpError } from "../utils/http-error.js";
import { createAccountService } from "./account.service.js";
import { createGameDataService } from "./game-data.service.js";
import { createProgressionService } from "./progression.service.js";

const settings = createAppSettingRepository(db);
const items = createGameItemRepository(db);

let clock: Date;
const advanceMinutes = (minutes: number) => {
    clock = new Date(clock.getTime() + minutes * 60_000);
};

function setup(source: GameDataSource = { fetchDataset: vi.fn(async () => fixtureDataset()) }) {
    const service = createGameDataService({ items, settings, source, now: () => clock });
    return { service, source };
}

async function refreshed(service: ReturnType<typeof setup>["service"]) {
    await service.refresh();
    await service.waitForRefresh();
}

beforeEach(async () => {
    clock = new Date("2026-12-19T10:00:00.000Z");
    await db.gameItem.deleteMany();
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("game data refresh", () => {
    it("reports no data before the first download", async () => {
        const { service } = setup();

        expect(await service.getStatus()).toMatchObject({
            available: false,
            itemCount: 0,
            fetchedAt: null,
            refreshing: false,
            lastError: null,
        });
    });

    it("imports the dataset in the background and records its source", async () => {
        const { service } = setup();

        const started = await service.refresh();
        expect(started.refreshing).toBe(true);
        await service.waitForRefresh();

        const status = await service.getStatus();
        expect(status).toMatchObject({
            available: true,
            itemCount: 9,
            sourceRef: "0123456789abcdef0123456789abcdef01234567",
            fetchedAt: clock.toISOString(),
            refreshing: false,
            stale: false,
        });
        expect(status.categories).not.toContainEqual(expect.objectContaining({ category: "Misc" }));
        expect(status.attribution).toMatch(/Digital Extremes/);
    });

    it("enforces a cooldown after success and a short wait after failure", async () => {
        const fetchDataset = vi
            .fn<GameDataSource["fetchDataset"]>()
            .mockRejectedValueOnce(new GameDataSourceError("Downloading Mods.json failed with HTTP 500."))
            .mockResolvedValue(fixtureDataset());
        const { service } = setup({ fetchDataset });

        await refreshed(service);
        expect((await service.getStatus()).lastError).toMatch(/HTTP 500/);
        await expect(service.refresh()).rejects.toBeInstanceOf(HttpError);

        advanceMinutes(2);
        await refreshed(service);
        expect((await service.getStatus()).lastError).toBeNull();

        advanceMinutes(30);
        const error = await service.refresh().catch((caught: unknown) => caught);
        expect((error as HttpError).status).toBe(429);
        expect((error as HttpError).retryAfterSeconds).toBeCloseTo(30 * 60, -1);
    });

    it("keeps the current data when a download is suspiciously small or fails", async () => {
        const fetchDataset = vi
            .fn<GameDataSource["fetchDataset"]>()
            .mockResolvedValueOnce(fixtureDataset())
            .mockResolvedValueOnce(fixtureDataset({ files: [{ file: "Mods", items: [{ uniqueName: "/A", name: "A", category: "Mods" }] }] }));
        const { service } = setup({ fetchDataset });

        await refreshed(service);
        advanceMinutes(61);
        await refreshed(service);

        const status = await service.getStatus();
        expect(status.itemCount).toBe(9);
        expect(status.lastError).toMatch(/current data was kept/);
    });

    it("marks data older than a week as stale", async () => {
        const { service } = setup();
        await refreshed(service);

        advanceMinutes(8 * 24 * 60);

        expect((await service.getStatus()).stale).toBe(true);
    });
});

describe("Codex search and details", () => {
    it("ranks exact and prefix matches first and hides excluded entries", async () => {
        const { service } = setup();
        await refreshed(service);

        const braton = await service.search({ query: "BRATON", category: null, limit: 10, offset: 0 });
        expect(braton.items.map((item) => item.name)).toEqual(["Braton Prime", "Mk1-Braton"]);

        const hidden = await service.search({ query: "hidden", category: null, limit: 10, offset: 0 });
        expect(hidden.total).toBe(0);

        const mods = await service.search({ query: "", category: "Mods", limit: 10, offset: 0 });
        expect(mods.items.map((item) => item.name)).toEqual(["Serration"]);
    });

    it("pages results", async () => {
        const { service } = setup();
        await refreshed(service);

        const page = await service.search({ query: "", category: null, limit: 2, offset: 2 });

        expect(page.total).toBe(8);
        expect(page.items).toHaveLength(2);
    });

    it("returns item details with related components, and 404 for unknown items", async () => {
        const { service } = setup();
        await refreshed(service);

        const excalibur = await service.getItem("/Lotus/Powersuits/Excalibur/Excalibur");
        expect(excalibur.components[0]?.name).toBe("Chassis");
        expect(excalibur.source.ref).toBe("0123456789abcdef0123456789abcdef01234567");

        await expect(service.getItem("/Lotus/Nope")).rejects.toMatchObject({ status: 404 });
        await expect(service.getItem("/Lotus/Types/Misc/Hidden")).rejects.toMatchObject({ status: 404 });
    });
});

describe("profile enrichment", () => {
    it("uses official names once game data exists", async () => {
        const { service: gameData } = setup();
        const account = createAccountService({
            profiles: createProfileRepository(db),
            settings,
            source: null,
            guard: createRequestGuard(settings),
            metadata: gameData,
            now: () => clock,
        });
        await account.importDocument(sampleProfileJson());

        const before = await account.getProfileView();
        expect(before.metadata).toMatchObject({ available: false, matchedItems: 0 });

        await refreshed(gameData);
        const after = await account.getProfileView();

        expect(after.metadata).toMatchObject({ available: true, matchedItems: 2, totalItems: 6 });
        expect(after.profile.masteryXp.items.map((item) => item.name)).toContain("Mk1-Braton");
    });
});

describe("/api/codex routes", () => {
    const app = () => {
        const { service } = setup();
        const accountService = createAccountService({
            profiles: createProfileRepository(db),
            settings,
            source: null,
            guard: createRequestGuard(settings),
        });
        return {
            service,
            app: createApp({
                gameDataService: service,
                accountService,
                progressionService: createProgressionService({
                    account: accountService,
                    gameData: service,
                    manual: createManualProgressRepository(db),
                }),
            }),
        };
    };

    it("refreshes, searches and returns details", async () => {
        const { app: server, service } = app();

        await request(server).post("/api/codex/refresh").expect(202);
        await service.waitForRefresh();

        const search = await request(server).get("/api/codex/search").query({ q: "serr" }).expect(200);
        expect(search.body.data.items[0].name).toBe("Serration");

        const item = await request(server)
            .get("/api/codex/item")
            .query({ id: "/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod" })
            .expect(200);
        expect(item.body.data.maxRank).toBe(10);

        const status = await request(server).get("/api/codex/status").expect(200);
        expect(status.body.data.available).toBe(true);
    });

    it("validates query parameters and reports refresh cooldowns with Retry-After", async () => {
        const { app: server, service } = app();

        await request(server).get("/api/codex/search").query({ limit: 500 }).expect(400);
        await request(server).get("/api/codex/item").expect(400);

        await request(server).post("/api/codex/refresh").expect(202);
        await service.waitForRefresh();
        const cooling = await request(server).post("/api/codex/refresh").expect(429);
        expect(Number(cooling.headers["retry-after"])).toBeGreaterThan(3000);
    });
});
