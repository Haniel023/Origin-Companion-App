import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { sampleProfileJson } from "../test/fixtures/profile.js";
import { createTestDependencies } from "../test/test-dependencies.js";

interface Objective {
    id: string;
    title: string;
    status: string;
    masked: boolean;
    manual: string | null;
    prerequisites: { label: string; state: string }[];
    drivers: { factor: string; value: number }[];
}

function setup() {
    const deps = createTestDependencies();
    return { app: createApp(deps), gameDataService: deps.gameDataService, accountService: deps.accountService };
}

async function withData(masteryRank = 12) {
    const context = setup();
    await context.gameDataService.refresh();
    await context.gameDataService.waitForRefresh();
    await context.accountService.importDocument(sampleProfileJson({ masteryRank }));
    return context;
}

async function roadmap(app: ReturnType<typeof createApp>) {
    const body = (await request(app).get("/api/planner/roadmap").expect(200)).body.data;
    const byId = new Map<string, Objective>(body.objectives.map((objective: Objective) => [objective.id, objective]));
    return { body, byId };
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

describe("roadmap", () => {
    it("works without a profile and treats missing evidence as unknown", async () => {
        const { app } = setup();
        const { body, byId } = await roadmap(app);

        expect(body.sources).toMatchObject({ profileConnected: false, gameDataAvailable: false });
        expect(body.preferences).toEqual({ goals: [], hideSpoilers: true });
        expect(body.recommended.length).toBeGreaterThan(0);
        expect(body.recommended.length).toBeLessThanOrEqual(5);

        // Without account evidence nothing is completed, and nothing is blocked by an unmet fact.
        expect(body.objectives.some((objective: Objective) => objective.status === "completed")).toBe(false);
        expect(byId.get("galvanized-chamber")?.status).toBe("actionable");
        expect(byId.get("galvanized-chamber")?.prerequisites[0]?.state).toBe("unknown");
        expect(body.verificationTasks.length).toBeGreaterThan(0);
    });

    it("uses the imported profile for completion and prerequisites", async () => {
        const { app } = await withData();
        const { body, byId } = await roadmap(app);

        expect(body.sources.profileConnected).toBe(true);
        expect(byId.get("mastery-rank-trading")?.status).toBe("completed");
        expect(byId.get("galvanized-chamber")).toMatchObject({ status: "actionable" });
        expect(byId.get("galvanized-chamber")?.prerequisites[0]?.state).toBe("met");
        expect(body.recommended).not.toContain("mastery-rank-trading");
    });

    it("blocks objectives whose prerequisites are not met", async () => {
        const { app } = await withData(1);
        const { byId } = await roadmap(app);

        expect(byId.get("mastery-rank-trading")?.status).toBe("actionable");
        // MR 1 and an unfinished Star Chart: no Arbitrations and no trading yet.
        expect(byId.get("helminth")?.status).toBe("blocked");
    });

    it("hides spoilers until the preference is turned off", async () => {
        const { app } = setup();

        const hidden = (await roadmap(app)).byId.get("archon-hunts");
        expect(hidden).toMatchObject({ masked: true, title: "Story objective (hidden)" });

        await request(app).put("/api/planner/preferences").send({ hideSpoilers: false }).expect(200);
        const shown = (await roadmap(app)).byId.get("archon-hunts");
        expect(shown).toMatchObject({ masked: false, title: "Complete an Archon Hunt" });
    });
});

describe("planner preferences", () => {
    it("persist valid goals", async () => {
        const { app } = setup();

        expect((await request(app).get("/api/planner/preferences").expect(200)).body.data).toEqual({
            goals: [],
            hideSpoilers: true,
        });

        const saved = await request(app).put("/api/planner/preferences").send({ goals: ["mastery", "economy"] }).expect(200);
        expect(saved.body.data).toEqual({ goals: ["mastery", "economy"], hideSpoilers: true });

        const { body, byId } = await roadmap(app);
        expect(body.preferences.goals).toEqual(["mastery", "economy"]);
        const goal = (id: string) => byId.get(id)?.drivers.find((driver) => driver.factor === "goal")?.value;
        expect(goal("mastery-rank-trading")).toBe(10);
        expect(goal("void-relics")).toBe(7);
        expect(goal("quest-vors-prize")).toBe(2);
    });

    it("reject invalid updates", async () => {
        const { app } = setup();
        const put = (body: unknown) => request(app).put("/api/planner/preferences").send(body as object);

        await put({}).expect(400);
        await put({ goals: ["mastery", "economy", "story", "combat"] }).expect(400);
        await put({ goals: ["mastery", "mastery"] }).expect(400);
        await put({ goals: ["fashion"] }).expect(400);
        await put({ hideSpoilers: "no" }).expect(400);
        await put({ goals: [], extra: true }).expect(400);

        expect((await request(app).get("/api/planner/preferences")).body.data.goals).toEqual([]);
    });
});

describe("objective corrections", () => {
    it("mark objectives complete or dismissed and can be cleared", async () => {
        const { app } = await withData();

        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "objective", key: "galvanized-chamber", status: "complete" })
            .expect(200);
        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "objective", key: "void-relics", status: "dismissed" })
            .expect(200);

        let { body, byId } = await roadmap(app);
        expect(byId.get("galvanized-chamber")).toMatchObject({ status: "completed", manual: "complete" });
        expect(byId.get("void-relics")).toMatchObject({ status: "dismissed", manual: "dismissed" });
        expect(body.recommended).not.toContain("galvanized-chamber");
        expect(body.recommended).not.toContain("void-relics");

        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "objective", key: "void-relics", status: null })
            .expect(200);
        ({ byId } = await roadmap(app));
        expect(byId.get("void-relics")).toMatchObject({ status: "actionable", manual: null });
    });

    it("reject unknown objectives and statuses", async () => {
        const { app } = setup();

        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "objective", key: "not-an-objective", status: "complete" })
            .expect(404);
        await request(app)
            .put("/api/progression/manual")
            .send({ kind: "objective", key: "galvanized-chamber", status: "mastered" })
            .expect(400);
    });
});

describe("session plans", () => {
    it("default to an hour, balanced, within budget", async () => {
        const { app } = await withData();

        const plan = (await request(app).get("/api/planner/session").expect(200)).body.data;
        expect(plan).toMatchObject({ minutes: 60, focus: "balanced", bufferMinutes: 0 });
        expect(plan.steps.length).toBeGreaterThan(0);
        expect(plan.plannedMinutes).toBeLessThanOrEqual(60);
    });

    it("follow the chosen focus", async () => {
        const { app } = await withData();

        const plan = (await request(app).get("/api/planner/session?minutes=30&focus=platinum").expect(200)).body.data;
        expect(plan.steps[0].objectiveId).toBe("void-relics");
        expect(plan.steps[0].reasons[0]).toMatch(/traded/);

        const relaxed = (await request(app).get("/api/planner/session?minutes=180&focus=relaxed").expect(200)).body.data;
        expect(relaxed.bufferMinutes).toBe(45);
        expect(relaxed.plannedMinutes).toBeLessThanOrEqual(135);
    });

    it("reject unsupported lengths, focuses and parameters", async () => {
        const { app } = setup();

        await request(app).get("/api/planner/session?minutes=45").expect(400);
        await request(app).get("/api/planner/session?focus=speedrun").expect(400);
        await request(app).get("/api/planner/session?minutes=60&extra=1").expect(400);
    });
});
