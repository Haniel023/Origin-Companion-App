import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { fakeWorldStateSource, WORLD_NOW, worldStateDocument, WorldStateUpstreamError } from "../test/fixtures/world-state.js";
import { createTestDependencies } from "../test/test-dependencies.js";

function setup(document = worldStateDocument()) {
    let clock = WORLD_NOW.getTime();
    const world = fakeWorldStateSource(document);
    const deps = createTestDependencies({ worldStateSource: world.source, now: () => new Date(clock) });
    return {
        app: createApp(deps),
        world,
        advance: (ms: number) => {
            clock += ms;
        },
        restart: () => createApp(createTestDependencies({ worldStateSource: world.source, now: () => new Date(clock) })),
    };
}

const get = async (app: ReturnType<typeof createApp>) => (await request(app).get("/api/world-state").expect(200)).body.data;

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

describe("world state", () => {
    it("fetches on first look, then serves the stored copy for two minutes", async () => {
        const { app, world, advance } = setup();

        const view = await get(app);
        expect(view).toMatchObject({
            available: true,
            platform: "pc",
            fetchedAt: WORLD_NOW.toISOString(),
            sourceTimestamp: "2026-12-24T11:55:00.000Z",
            stale: false,
            lastError: null,
        });
        expect(view.attribution).toMatch(/WarframeStat\.us/);
        expect(view.fissures).toHaveLength(4);
        expect(view.highlights.length).toBeGreaterThan(3);
        expect(world.calls()).toBe(1);

        advance(90_000);
        await get(app);
        expect(world.calls()).toBe(1);

        advance(60_000);
        expect((await get(app)).fetchedAt).toBe("2026-12-24T12:02:30.000Z");
        expect(world.calls()).toBe(2);
    });

    it("keeps the last good copy when an update fails and says so", async () => {
        const { app, world, advance } = setup();
        await get(app);

        world.fail(new WorldStateUpstreamError("The world state service answered with HTTP 502.", 502));
        advance(3 * 60_000);
        const view = await get(app);
        expect(view).toMatchObject({ available: true, stale: true, lastError: "The world state service answered with HTTP 502." });
        expect(view.fetchedAt).toBe(WORLD_NOW.toISOString());
        // Failures are not retried on every look.
        await get(app);
        expect(world.calls()).toBe(2);

        world.succeed();
        advance(61_000);
        expect(await get(app)).toMatchObject({ stale: false, lastError: null });
        expect(world.calls()).toBe(3);
    });

    it("reports when nothing could be loaded", async () => {
        const { app, world } = setup();
        world.fail(new WorldStateUpstreamError("The world state service could not be reached."));

        expect(await get(app)).toMatchObject({ available: false, stale: false, lastError: "The world state service could not be reached.", fissures: [], highlights: [] });
    });

    it("rejects documents that are not world state", async () => {
        const { app } = setup({ unexpected: true });
        expect(await get(app)).toMatchObject({ available: false, lastError: "The world state response had an unexpected format." });
    });

    it("loads the stored copy after a restart without asking again", async () => {
        const { app, world, restart, advance } = setup();
        await get(app);
        advance(30_000);

        expect((await get(restart())).fetchedAt).toBe(WORLD_NOW.toISOString());
        expect(world.calls()).toBe(1);
    });

    it("marks old source data as stale and drops what has ended", async () => {
        const { app } = setup(worldStateDocument({ timestamp: "2026-12-24T10:00:00.000Z" }));
        const view = await get(app);
        expect(view.stale).toBe(true);
        expect(view.fissures.some((fissure: { id: string }) => fissure.id === "f3")).toBe(false);
    });

    it("limits manual refreshes and follows the source's backoff", async () => {
        const { app, world, advance } = setup();
        await get(app);

        const early = await request(app).post("/api/world-state/refresh").expect(429);
        expect(Number(early.headers["retry-after"])).toBe(60);

        advance(61_000);
        await request(app).post("/api/world-state/refresh").expect(200);
        expect(world.calls()).toBe(2);

        world.fail(new WorldStateUpstreamError("The world state service asked to slow down.", 429, 300));
        advance(61_000);
        expect((await request(app).post("/api/world-state/refresh").expect(200)).body.data.lastError).toMatch(/slow down/);
        advance(3 * 60_000);
        const view = await get(app);
        expect(view.nextRefreshAllowedAt).toBe(new Date(WORLD_NOW.getTime() + 122_000 + 300_000).toISOString());
        expect(world.calls()).toBe(3);
    });

    it("uses the roadmap for access and the spoiler setting", async () => {
        const { app } = setup();

        const hidden = await get(app);
        // Spoilers are hidden by default and nothing confirms The New War yet.
        expect(hidden.archonHunt).toMatchObject({ hidden: true, boss: null, access: { state: "unknown" } });
        expect(hidden.sortie.access).toMatchObject({ state: "unknown", objectiveId: "quest-war-within" });
        expect(hidden.highlights.some((highlight: { id: string }) => highlight.id === "archon-hunt")).toBe(false);

        await request(app).put("/api/planner/preferences").send({ hideSpoilers: false }).expect(200);
        await request(app).put("/api/progression/manual").send({ kind: "objective", key: "quest-new-war", status: "complete" }).expect(200);
        const shown = await get(app);
        expect(shown.archonHunt).toMatchObject({ hidden: false, boss: "Archon Amar", access: { state: "met" } });
        expect(shown.highlights.some((highlight: { id: string }) => highlight.id === "archon-hunt")).toBe(true);
    });
});
