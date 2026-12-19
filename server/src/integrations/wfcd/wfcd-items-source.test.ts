import { describe, expect, it, vi } from "vitest";

import { createWfcdItemsSource, GameDataSourceError, type WfcdReferenceFile } from "./wfcd-items-source.js";

const SHA = "0123456789abcdef0123456789abcdef01234567";

function source(handler: (url: string) => Response | Error, referenceFiles: readonly WfcdReferenceFile[] = []) {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const result = handler(String(input));
        if (result instanceof Error) throw result;
        return result;
    });
    return {
        fetchMock,
        source: createWfcdItemsSource({
            fetch: fetchMock as unknown as typeof fetch,
            files: ["Warframes", "Mods"],
            referenceFiles,
            maxFileBytes: 1024,
        }),
    };
}

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });

describe("WFCD items source", () => {
    it("pins every file to the latest data commit", async () => {
        const { source: wfcd, fetchMock } = source((url) =>
            url.startsWith("https://api.github.com/")
                ? json([{ sha: SHA, commit: { committer: { date: "2026-12-18T00:00:00Z" } } }])
                : json([{ uniqueName: "/X", name: "X", category: "Misc" }])
        );

        const dataset = await wfcd.fetchDataset();

        expect(dataset).toMatchObject({ ref: SHA, updatedAt: "2026-12-18T00:00:00Z" });
        expect(dataset.files.map((file) => file.file)).toEqual(["Warframes", "Mods"]);
        expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
            "https://api.github.com/repos/WFCD/warframe-items/commits?path=data/json&per_page=1",
            `https://raw.githubusercontent.com/WFCD/warframe-items/${SHA}/data/json/Warframes.json`,
            `https://raw.githubusercontent.com/WFCD/warframe-items/${SHA}/data/json/Mods.json`,
        ]);
    });

    it("refuses redirects and sets a timeout on every request", async () => {
        const { source: wfcd, fetchMock } = source((url) => (url.startsWith("https://api.github.com/") ? json([]) : json([])));
        await wfcd.fetchDataset();

        for (const call of fetchMock.mock.calls) {
            const init = (call as unknown as [string, RequestInit])[1];
            expect(init.redirect).toBe("error");
            expect(init.signal).toBeInstanceOf(AbortSignal);
        }
    });

    it("downloads reference tables pinned to the worldstate-data commit", async () => {
        const REFERENCE_SHA = "89abcdef0123456789abcdef0123456789abcdef";
        const { source: wfcd, fetchMock } = source(
            (url) =>
                url.includes("warframe-worldstate-data/commits")
                    ? json([{ sha: REFERENCE_SHA, commit: { committer: { date: "2026-12-17T00:00:00Z" } } }])
                    : url.startsWith("https://api.github.com/")
                      ? json([{ sha: SHA, commit: { committer: { date: "2026-12-18T00:00:00Z" } } }])
                      : url.includes("solNodes")
                        ? json({ SolNode27: { value: "E Prime (Earth)" } })
                        : json([]),
            ["solNodes"]
        );

        const dataset = await wfcd.fetchDataset();

        expect(dataset.reference).toEqual({
            ref: REFERENCE_SHA,
            updatedAt: "2026-12-17T00:00:00Z",
            files: [{ file: "solNodes", data: { SolNode27: { value: "E Prime (Earth)" } } }],
        });
        expect(fetchMock.mock.calls.map(([url]) => String(url)).slice(-2)).toEqual([
            "https://api.github.com/repos/WFCD/warframe-worldstate-data/commits?path=data&per_page=1",
            `https://raw.githubusercontent.com/WFCD/warframe-worldstate-data/${REFERENCE_SHA}/data/solNodes.json`,
        ]);
    });

    it("rejects a reference table that is not an object", async () => {
        const { source: wfcd } = source(
            (url) => (url.startsWith("https://api.github.com/") ? json([]) : url.includes("solNodes") ? json([1, 2]) : json([])),
            ["solNodes"]
        );

        await expect(wfcd.fetchDataset()).rejects.toThrow(/does not contain a lookup table/);
    });

    it("falls back to the master branch when the GitHub API is unavailable", async () => {
        const { source: wfcd } = source((url) => (url.startsWith("https://api.github.com/") ? json({ message: "rate limited" }, 403) : json([])));

        expect((await wfcd.fetchDataset()).ref).toBe("master");
    });

    it.each([
        ["an HTTP error", () => new Response("", { status: 404 }), /HTTP 404/],
        ["invalid JSON", () => new Response("{oops", { status: 200 }), /not valid JSON/],
        ["a non-list", () => json({ items: [] }), /does not contain a list/],
        ["an oversized file", () => new Response("x".repeat(2048), { status: 200 }), /larger than expected/],
        ["a network failure", () => new TypeError("offline"), /could not be reached/],
        ["a timeout", () => new DOMException("timed out", "TimeoutError"), /timed out/],
    ])("reports %s as a readable error", async (_label, fileResponse, message) => {
        const { source: wfcd } = source((url) => (url.startsWith("https://api.github.com/") ? json([]) : fileResponse()));

        const error = await wfcd.fetchDataset().catch((caught: unknown) => caught);
        expect(error).toBeInstanceOf(GameDataSourceError);
        expect((error as Error).message).toMatch(message);
    });
});
