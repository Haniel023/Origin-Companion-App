import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { parseProfileDocument } from "../integrations/warframe-profile/profile-document.js";
import { createRequestGuard } from "../integrations/warframe-profile/request-guard.js";
import { createAppSettingRepository } from "../repositories/app-setting.repository.js";
import { createProfileRepository } from "../repositories/profile.repository.js";
import { createGameItemRepository } from "../repositories/game-item.repository.js";
import { createManualProgressRepository } from "../repositories/manual-progress.repository.js";
import { createAccountService } from "../services/account.service.js";
import { createGameDataService } from "../services/game-data.service.js";
import { createProgressionService } from "../services/progression.service.js";
import { fixtureDataset } from "../test/fixtures/wfcd.js";
import { SAMPLE_ACCOUNT_ID, sampleProfileJson } from "../test/fixtures/profile.js";

const settings = createAppSettingRepository(db);
const fetchProfile = vi.fn(async () => parseProfileDocument(sampleProfileJson()));

const gameDataService = createGameDataService({
    items: createGameItemRepository(db),
    settings,
    source: { fetchDataset: async () => fixtureDataset() },
});
const accountService = createAccountService({
    profiles: createProfileRepository(db),
    settings,
    source: { fetchProfile },
    guard: createRequestGuard(settings),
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

beforeEach(async () => {
    fetchProfile.mockClear();
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("/api/account", () => {
    it("GET reports the disconnected state", async () => {
        const response = await request(app).get("/api/account").expect(200);

        expect(response.body).toMatchObject({ success: true, data: { connected: false, account: null } });
    });

    it("POST /connect validates the account ID before any lookup", async () => {
        const response = await request(app).post("/api/account/connect").send({ accountId: "abc" }).expect(400);

        expect(response.body.message).toBe("Invalid request body");
        expect(response.body.errors[0].path).toBe("accountId");
        expect(fetchProfile).not.toHaveBeenCalled();
    });

    it("POST /connect accepts mixed case and surrounding spaces", async () => {
        const response = await request(app)
            .post("/api/account/connect")
            .send({ accountId: `  ${SAMPLE_ACCOUNT_ID.toUpperCase()} ` })
            .expect(201);

        expect(fetchProfile).toHaveBeenCalledWith(SAMPLE_ACCOUNT_ID);
        expect(response.body.data.account.accountIdMasked).toBe("0123…4567");
    });

    it("POST /import accepts a text body and GET /profile returns the normalized view", async () => {
        await request(app)
            .post("/api/account/import")
            .set("Content-Type", "text/plain")
            .send(sampleProfileJson())
            .expect(201);

        const profile = await request(app).get("/api/account/profile").expect(200);
        expect(profile.body.data.profile).toMatchObject({ displayName: "SampleTenno", masteryRank: 12 });
        expect(profile.body.data.snapshot.source).toBe("import");

        const snapshots = await request(app).get("/api/account/snapshots").expect(200);
        expect(snapshots.body.data).toHaveLength(1);
        expect(JSON.stringify(snapshots.body)).not.toContain("raw");
    });

    it("POST /import explains unreadable files and missing bodies", async () => {
        const bad = await request(app)
            .post("/api/account/import")
            .set("Content-Type", "text/plain")
            .send("not a profile")
            .expect(400);
        expect(bad.body.message).toMatch(/neither JSON nor a saved web page/);

        await request(app).post("/api/account/import").expect(400);
    });

    it("POST /sync defaults to a manual trigger and reports the outcome", async () => {
        await request(app).post("/api/account/connect").send({ accountId: SAMPLE_ACCOUNT_ID }).expect(201);

        const response = await request(app).post("/api/account/sync").expect(200);

        expect(response.body.data.outcome).toBe("cooldown");
        await request(app).post("/api/account/sync").send({ trigger: "sometimes" }).expect(400);
    });

    it("DELETE removes the account", async () => {
        await request(app).post("/api/account/import").set("Content-Type", "text/plain").send(sampleProfileJson());

        const response = await request(app).delete("/api/account").expect(200);

        expect(response.body.data.connected).toBe(false);
        await request(app).get("/api/account/profile").expect(404);
    });

    it("PUT /preferences validates input", async () => {
        const ok = await request(app).put("/api/account/preferences").send({ syncOnLaunch: false }).expect(200);
        expect(ok.body.data).toEqual({ syncOnLaunch: false, cooldownMinutes: 120 });

        await request(app).put("/api/account/preferences").send({ cooldownMinutes: 1 }).expect(400);
        await request(app).put("/api/account/preferences").send({}).expect(400);
        await request(app).put("/api/account/preferences").send({ password: "x" }).expect(400);
    });
});
