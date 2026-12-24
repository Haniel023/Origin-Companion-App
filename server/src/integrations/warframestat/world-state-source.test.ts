import { describe, expect, it } from "vitest";

import { createWorldStateSource, WORLD_STATE_URL } from "./world-state-source.js";

function sourceReplying(reply: () => Response | Promise<Response>) {
    const requests: Array<{ url: string; headers: Record<string, string> }> = [];
    const source = createWorldStateSource({
        fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
            requests.push({ url: String(input), headers: init?.headers as Record<string, string> });
            return reply();
        }) as typeof fetch,
    });
    return { source, requests };
}

describe("world state source", () => {
    it("asks the fixed host for the English PC world state", async () => {
        const { source, requests } = sourceReplying(() => new Response(JSON.stringify({ timestamp: "2026-12-24T12:00:00.000Z" })));

        await expect(source.fetchWorldState()).resolves.toEqual({ timestamp: "2026-12-24T12:00:00.000Z" });
        expect(requests[0]!.url).toBe(WORLD_STATE_URL);
        expect(WORLD_STATE_URL).toBe("https://api.warframestat.us/pc/?language=en");
        expect(requests[0]!.headers["User-Agent"]).toMatch(/^OriginCompanion\//);
    });

    it("turns failures into readable errors", async () => {
        await expect(sourceReplying(() => new Response("busy", { status: 503 })).source.fetchWorldState()).rejects.toMatchObject({
            status: 503,
            message: "The world state service answered with HTTP 503.",
        });
        await expect(sourceReplying(() => new Response("<html>")).source.fetchWorldState()).rejects.toThrow(/not JSON/);
        await expect(
            sourceReplying(() => {
                throw new TypeError("fetch failed");
            }).source.fetchWorldState()
        ).rejects.toThrow(/could not be reached/);
        await expect(
            sourceReplying(() => new Response("{}", { headers: { "Content-Length": String(10 * 1024 * 1024) } })).source.fetchWorldState()
        ).rejects.toThrow(/too large/);
    });

    it("reports how long to wait after a 429", async () => {
        await expect(
            sourceReplying(() => new Response("", { status: 429, headers: { "Retry-After": "90" } })).source.fetchWorldState()
        ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 90 });
        await expect(sourceReplying(() => new Response("", { status: 429 })).source.fetchWorldState()).rejects.toMatchObject({
            retryAfterSeconds: 120,
        });
    });
});
