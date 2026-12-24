import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { fakeMarketSource } from "../test/fixtures/market.js";
import { createTestDependencies } from "../test/test-dependencies.js";

function setup(options: { now?: () => Date } = {}) {
    const market = fakeMarketSource();
    const deps = createTestDependencies({ marketSource: market.source, ...options });
    return { app: createApp(deps), market, gameDataService: deps.gameDataService };
}

async function withItems(options: { now?: () => Date } = {}) {
    const context = setup(options);
    await request(context.app).post("/api/market/items/refresh").expect(200);
    return context;
}

beforeEach(async () => {
    await db.marketWatch.deleteMany();
    await db.marketSnapshot.deleteMany();
    await db.marketItem.deleteMany();
    await db.gameReference.deleteMany();
    await db.gameItem.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("market item list", () => {
    it("starts empty, downloads once and then waits for the cooldown", async () => {
        const { app, market } = setup();

        const before = (await request(app).get("/api/market/status").expect(200)).body.data;
        expect(before).toMatchObject({ itemsAvailable: false, itemCount: 0, preferences: { platform: "pc", crossplay: true } });
        expect(before.attribution).toMatch(/warframe\.market/);
        expect((await request(app).get("/api/market/item/serration").expect(409)).body.message).toMatch(/Download the market item list/);

        const after = (await request(app).post("/api/market/items/refresh").expect(200)).body.data;
        expect(after).toMatchObject({ itemsAvailable: true, itemCount: 7, lastError: null });
        expect(after.nextRefreshAllowedAt).not.toBeNull();

        const again = await request(app).post("/api/market/items/refresh").expect(429);
        expect(Number(again.headers["retry-after"])).toBeGreaterThan(0);
        expect(market.calls.filter((call) => call === "items")).toHaveLength(1);
    });

    it("searches the stored list without asking warframe.market", async () => {
        const { app, market } = await withItems();
        const calls = market.calls.length;

        const result = (await request(app).get("/api/market/search?q=BRATON").expect(200)).body.data;
        expect(result.items.map((item: { slug: string }) => item.slug)).toEqual([
            "braton_prime_barrel",
            "braton_prime_receiver",
            "braton_prime_set",
        ]);
        expect(result.items[0].thumbUrl).toMatch(/^https:\/\/warframe\.market\/static\/assets\//);
        expect(market.calls).toHaveLength(calls);

        await request(app).get("/api/market/search?q=x&extra=1").expect(400);
    });
});

describe("market item view", () => {
    it("summarizes listings, records a snapshot and adds history and farming estimates", async () => {
        const { app, gameDataService } = await withItems();
        await gameDataService.refresh();
        await gameDataService.waitForRefresh();

        const view = (await request(app).get("/api/market/item/serration").expect(200)).body.data;
        expect(view.variants).toEqual([
            { rank: 0, subtype: null },
            { rank: 10, subtype: null },
        ]);
        expect(view.orders.variant).toEqual({ rank: 0, subtype: null });
        expect(view.orders.sell).toMatchObject({ best: 9, medianOfBest: 11, sampleSize: 5, ingameCount: 6 });
        expect(view.orders.buy).toMatchObject({ best: 7 });
        expect(view.orders.cached).toBe(false);
        expect(view.marketUrl).toBe("https://warframe.market/items/serration");
        expect(view.history.closed.map((day: { date: string }) => day.date)).toEqual(["2026-12-18", "2026-12-19"]);
        expect(view.history.snapshots).toHaveLength(1);
        expect(view.history.snapshots[0]).toMatchObject({ lowestSell: 9, medianSell: 11, highestBuy: 7 });
        expect(view.farm.gameItemName).toBe("Serration");
        expect(view.farm.sources.map((source: { location: string }) => source.location)).toEqual([
            "Earth/E Prime (Exterminate)",
            "Mercury/Apollodorus (Survival), Rotation A",
        ]);
        expect(JSON.stringify(view)).not.toMatch(/ingameName|SomePlayer/);

        // Cached within five minutes: no new snapshot.
        const again = (await request(app).get("/api/market/item/serration").expect(200)).body.data;
        expect(again.orders.cached).toBe(true);
        expect(again.history.snapshots).toHaveLength(1);

        const maxRank = (await request(app).get("/api/market/item/serration?rank=10").expect(200)).body.data;
        expect(maxRank.orders.sell.best).toBe(40);
        expect(maxRank.history.closed).toHaveLength(1);
    });

    it("matches part blueprints to game data components and prices subtypes", async () => {
        const { app, gameDataService } = await withItems();
        await gameDataService.refresh();
        await gameDataService.waitForRefresh();

        const chassis = (await request(app).get("/api/market/item/excalibur_chassis_blueprint").expect(200)).body.data;
        expect(chassis.farm.sources[0]).toMatchObject({ location: "Venus/Fossa (Assassination)", isRelic: false });
        expect(chassis.orders.sell.count).toBe(0);

        const relic = (await request(app).get("/api/market/item/lith_a1_relic?subtype=radiant").expect(200)).body.data;
        expect(relic.orders.sell.best).toBe(25);

        // Ranked mods with variants never mix the variants' prices.
        const vitality = (await request(app).get("/api/market/item/vitality").expect(200)).body.data;
        expect(vitality.variants).toHaveLength(4);
        expect(vitality.orders.variant).toEqual({ rank: 0, subtype: "regular" });
        expect(vitality.orders.sell.best).toBe(4);
        const maxRegular = (await request(app).get("/api/market/item/vitality?rank=10").expect(200)).body.data;
        expect(maxRegular.orders).toMatchObject({ variant: { rank: 10, subtype: "regular" }, sell: { best: 20 } });
        const maxVariant = (await request(app).get("/api/market/item/vitality?rank=10&subtype=atragraph").expect(200)).body.data;
        expect(maxVariant.orders.sell.best).toBe(200);
    });

    it("rejects invalid variants and slugs", async () => {
        const { app } = await withItems();

        await request(app).get("/api/market/item/serration?rank=11").expect(400);
        await request(app).get("/api/market/item/serration?subtype=radiant").expect(400);
        await request(app).get("/api/market/item/serration?rank=1&subtype=intact").expect(400);
        await request(app).get("/api/market/item/lith_a1_relic?rank=1").expect(400);
        await request(app).get("/api/market/item/Not-A-Slug").expect(400);
        await request(app).get("/api/market/item/unknown_item").expect(404);
    });

    it("explains a backoff and still shows the page when only history fails", async () => {
        const { app, market } = await withItems();

        market.failStatistics();
        const view = (await request(app).get("/api/market/item/serration").expect(200)).body.data;
        expect(view.history.closed).toEqual([]);
        expect(view.history.closedError).toMatch(/HTTP 500/);

        market.backoff(45);
        const slowed = await request(app).get("/api/market/item/braton_prime_set").expect(503);
        expect(slowed.headers["retry-after"]).toBe("45");
        expect(slowed.body.message).toMatch(/slow down/);
        expect((await request(app).get("/api/market/status")).body.data.backoffUntil).not.toBeNull();
    });
});

describe("set comparison", () => {
    it("adds up the parts, counting how many of each the set needs", async () => {
        const { app } = await withItems();

        const comparison = (await request(app).get("/api/market/item/braton_prime_set/set").expect(200)).body.data;
        expect(comparison.set).toMatchObject({ slug: "braton_prime_set", medianOfBest: 52.5 });
        expect(comparison.parts).toEqual([
            expect.objectContaining({ slug: "braton_prime_receiver", quantity: 1, medianOfBest: 21 }),
            expect.objectContaining({ slug: "braton_prime_barrel", quantity: 2, medianOfBest: 15 }),
        ]);
        expect(comparison.partsTotal).toBe(51);

        await request(app).get("/api/market/item/serration/set").expect(400);
    });
});

describe("market preferences", () => {
    it("change the platform used for lookups", async () => {
        const { app, market } = await withItems();

        await request(app).put("/api/market/preferences").send({}).expect(400);
        await request(app).put("/api/market/preferences").send({ platform: "pc", extra: true }).expect(400);
        await request(app).put("/api/market/preferences").send({ platform: "dreamcast" }).expect(400);
        const saved = (await request(app).put("/api/market/preferences").send({ platform: "xbox", crossplay: false }).expect(200)).body.data;
        expect(saved).toEqual({ platform: "xbox", crossplay: false });

        await request(app).get("/api/market/item/serration").expect(200);
        expect(market.calls).toContain("orders:serration:xbox");
    });
});

describe("watchlist", () => {
    it("adds, lists, refreshes and removes items", async () => {
        const { app } = await withItems();

        await request(app).put("/api/market/watchlist").send({ slug: "unknown_item" }).expect(404);
        await request(app).put("/api/market/watchlist").send({ slug: "serration", rank: 11 }).expect(400);
        await request(app).put("/api/market/watchlist").send({ slug: "serration", targetPrice: 0 }).expect(400);

        const added = (await request(app).put("/api/market/watchlist").send({ slug: "serration", targetPrice: 12 }).expect(200)).body.data;
        // Ranked items are watched at one rank so prices are never mixed.
        expect(added).toMatchObject({ slug: "serration", rank: 0, subtype: null, targetPrice: 12 });
        await request(app).put("/api/market/watchlist").send({ slug: "lith_a1_relic" }).expect(200);

        let list = (await request(app).get("/api/market/watchlist").expect(200)).body.data;
        expect(list.map((entry: { slug: string; latest: unknown }) => [entry.slug, entry.latest])).toEqual([
            ["serration", null],
            ["lith_a1_relic", null],
        ]);

        expect((await request(app).post("/api/market/watchlist/refresh").expect(200)).body.data).toEqual({ refreshed: 2, failed: 0, skipped: 0 });
        list = (await request(app).get("/api/market/watchlist")).body.data;
        expect(list[0]).toMatchObject({ item: { name: "Serration" }, latest: { medianSell: 11 }, atTarget: true });
        expect(list[1]).toMatchObject({ subtype: "intact", latest: { lowestSell: 5 }, atTarget: false });

        await request(app).delete("/api/market/watchlist/serration").expect(200);
        await request(app).delete("/api/market/watchlist/serration").expect(404);
        expect((await request(app).get("/api/market/watchlist")).body.data).toHaveLength(1);
    });

    it("stops refreshing when warframe.market asks to slow down", async () => {
        const { app, market } = await withItems();
        await request(app).put("/api/market/watchlist").send({ slug: "serration" }).expect(200);
        await request(app).put("/api/market/watchlist").send({ slug: "braton_prime_set" }).expect(200);

        market.backoff(30);
        expect((await request(app).post("/api/market/watchlist/refresh").expect(200)).body.data).toEqual({ refreshed: 0, failed: 0, skipped: 2 });
    });
});
