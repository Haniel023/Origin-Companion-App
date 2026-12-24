import { describe, expect, it } from "vitest";

import { createWarframeMarketSource, MarketBackoffError, MarketUpstreamError } from "./market-source.js";

const PC = { platform: "pc" as const, crossplay: true };

interface Recorded {
    url: string;
    headers: Record<string, string>;
    at: number;
}

/** A fake fetch with a controllable clock; replies are taken in order. */
function harness(replies: Array<() => Response>) {
    let clock = 1_000_000;
    const requests: Recorded[] = [];
    const source = createWarframeMarketSource({
        minIntervalMs: 600,
        now: () => clock,
        sleep: async (ms) => {
            clock += ms;
        },
        fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
            requests.push({ url: String(input), headers: init?.headers as Record<string, string>, at: clock });
            const reply = replies.shift();
            if (!reply) throw new Error("no reply queued");
            return reply();
        }) as typeof fetch,
    });
    return { source, requests, advance: (ms: number) => (clock += ms) };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => () =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const ORDER = {
    id: "x",
    type: "sell",
    platinum: 10,
    quantity: 1,
    perTrade: 1,
    rank: 0,
    visible: true,
    createdAt: "2026-12-20T00:00:00Z",
    updatedAt: "2026-12-20T00:00:00Z",
    itemId: "i",
    user: { id: "u", ingameName: "SomePlayer", slug: "someplayer", reputation: 3, platform: "pc", crossplay: true, status: "ingame" },
};

describe("warframe.market source", () => {
    it("sends identifying, read-only requests to the fixed host and drops player identities", async () => {
        const { source, requests } = harness([json({ apiVersion: "0.25.0", data: [ORDER, { ...ORDER, visible: false }], error: null })]);

        const orders = await source.fetchOrders("serration", PC);

        expect(requests[0]!.url).toBe("https://api.warframe.market/v2/orders/item/serration");
        expect(requests[0]!.headers).toMatchObject({ Platform: "pc", Crossplay: "true", Language: "en" });
        expect(requests[0]!.headers["User-Agent"]).toMatch(/^OriginCompanion\//);
        expect(Object.keys(requests[0]!.headers)).not.toContain("Authorization");
        expect(orders).toHaveLength(1);
        expect(orders[0]!.user).toEqual({ status: "ingame", platform: "pc", crossplay: true });
        expect(JSON.stringify(orders)).not.toContain("SomePlayer");
    });

    it("spaces requests and sends one at a time", async () => {
        const reply = json({ data: [] });
        const { source, requests } = harness([reply, reply, reply]);

        await Promise.all([source.fetchOrders("a", PC), source.fetchOrders("b", PC), source.fetchOrders("c", PC)]);

        expect(requests.map((request) => request.at - requests[0]!.at)).toEqual([0, 600, 1200]);
    });

    it("shares one request between identical lookups in flight", async () => {
        const { source, requests } = harness([json({ data: [ORDER] })]);

        const [first, second] = await Promise.all([source.fetchOrders("serration", PC), source.fetchOrders("serration", PC)]);

        expect(requests).toHaveLength(1);
        expect(first).toEqual(second);
    });

    it("stops sending anything while a 429 backoff runs", async () => {
        const { source, requests, advance } = harness([json({}, 429, { "Retry-After": "30" }), json({ data: [] })]);

        await expect(source.fetchOrders("serration", PC)).rejects.toMatchObject({ name: "MarketBackoffError", retryAfterSeconds: 30 });
        expect(source.backoffUntil()).not.toBeNull();
        await expect(source.fetchOrders("serration", PC)).rejects.toBeInstanceOf(MarketBackoffError);
        expect(requests).toHaveLength(1);

        advance(31_000);
        await expect(source.fetchOrders("serration", PC)).resolves.toEqual([]);
        expect(requests).toHaveLength(2);
    });

    it("treats 509 like 429 with a default wait", async () => {
        const { source } = harness([json({}, 509)]);
        await expect(source.fetchItems()).rejects.toMatchObject({ retryAfterSeconds: 60 });
    });

    it("validates responses and slugs", async () => {
        const { source, requests } = harness([
            json({ data: [{ id: "1", slug: "ok_item", gameRef: "/Lotus/X", tags: [], i18n: { en: { name: "Ok" } } }, { broken: true }] }),
            json({ data: [{ broken: true }] }),
            json({ nope: 1 }),
            () => new Response("<html>", { status: 200 }),
            json({}, 404),
            json({}, 500),
        ]);

        expect((await source.fetchItems()).map((item) => item.slug)).toEqual(["ok_item"]);
        await expect(source.fetchItems()).rejects.toThrow(/unexpected format/);
        await expect(source.fetchOrders("x", PC)).rejects.toThrow(/unexpected format/);
        await expect(source.fetchOrders("y", PC)).rejects.toThrow(/not JSON/);
        await expect(source.fetchOrders("z", PC)).rejects.toMatchObject({ status: 404 });
        await expect(source.fetchOrders("w", PC)).rejects.toThrow(/HTTP 500/);

        await expect(source.fetchOrders("../admin", PC)).rejects.toBeInstanceOf(MarketUpstreamError);
        expect(requests).toHaveLength(6);
    });

    it("reads closed-order statistics from v1", async () => {
        const { source, requests } = harness([
            json({
                payload: {
                    statistics_closed: {
                        "48hours": [],
                        "90days": [{ datetime: "2026-12-19T00:00:00.000+00:00", volume: 3, min_price: 1, max_price: 5, avg_price: 3, median: 3, mod_rank: 0 }],
                    },
                    statistics_live: {},
                },
            }),
        ]);

        expect(await source.fetchStatistics("serration", PC)).toHaveLength(1);
        expect(requests[0]!.url).toBe("https://api.warframe.market/v1/items/serration/statistics");
    });
});
