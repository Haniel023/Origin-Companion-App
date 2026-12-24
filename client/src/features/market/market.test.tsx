import type {
  MarketItemSummary,
  MarketItemView,
  MarketStatus,
  SetComparison,
  WatchlistItem,
} from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";
import { formatDuration, formatPlatinum, parseVariant, variantLabel } from "./market-format";

/** Synthetic market data for tests; prices are invented. */
const EMPTY_STATUS: MarketStatus = {
  itemsAvailable: false,
  itemCount: 0,
  itemsFetchedAt: null,
  itemsStale: false,
  refreshing: false,
  lastError: null,
  nextRefreshAllowedAt: null,
  backoffUntil: null,
  preferences: { platform: "pc", crossplay: true },
  attribution: "Sample market attribution.",
};

const READY_STATUS: MarketStatus = {
  ...EMPTY_STATUS,
  itemsAvailable: true,
  itemCount: 2,
  itemsFetchedAt: "2026-12-20T00:00:00.000Z",
};

const summary = (overrides: Partial<MarketItemSummary>): MarketItemSummary => ({
  slug: "sample",
  name: "Sample",
  tags: [],
  maxRank: null,
  subtypes: [],
  ducats: null,
  vaulted: null,
  thumbUrl: null,
  gameRef: "/Lotus/Sample",
  ...overrides,
});

const SERRATION = summary({ slug: "serration", name: "Serration", tags: ["mod", "rare"], maxRank: 10 });
const BRATON_SET = summary({ slug: "braton_prime_set", name: "Braton Prime Set", tags: ["set", "prime"], ducats: 100 });

const side = (best: number | null, medianOfBest: number | null) => ({
  count: best === null ? 0 : 6,
  ingameCount: best === null ? 0 : 5,
  best,
  medianOfBest,
  sampleSize: best === null ? 0 : 5,
  top:
    best === null
      ? []
      : [{ platinum: best, quantity: 2, status: "ingame" as const, platform: "pc", crossplay: true, updatedAt: "2026-12-20T00:00:00.000Z" }],
});

function view(item: MarketItemSummary, overrides: Partial<MarketItemView> = {}): MarketItemView {
  return {
    item,
    wikiUrl: null,
    marketUrl: `https://warframe.market/items/${item.slug}`,
    variants: [{ rank: null, subtype: null }],
    orders: {
      variant: { rank: null, subtype: null },
      sell: side(9, 11),
      buy: side(7, 7),
      totalListings: 40,
      fetchedAt: new Date().toISOString(),
      cached: false,
    },
    history: { closed: [], closedFetchedAt: null, closedError: null, snapshots: [] },
    farm: { gameItemName: null, tradable: true, sources: [], notes: ["Sample note."] },
    watch: null,
    preferences: { platform: "pc", crossplay: true },
    ...overrides,
  };
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

const SERRATION_VIEW = (rank: number): MarketItemView =>
  view(SERRATION, {
    variants: [
      { rank: 0, subtype: null },
      { rank: 10, subtype: null },
    ],
    orders: { ...view(SERRATION).orders, variant: { rank, subtype: null }, sell: rank === 10 ? side(40, 42) : side(9, 11) },
    history: {
      closed: [
        { date: daysAgo(20), volume: 100, median: 30, min: 20, max: 40, average: 30 },
        { date: daysAgo(2), volume: 25, median: 12, min: 9, max: 15, average: 12 },
        { date: daysAgo(1), volume: 30, median: 11, min: 8, max: 14, average: 11 },
      ],
      closedFetchedAt: "2026-12-20T00:00:00.000Z",
      closedError: null,
      snapshots: [{ capturedAt: "2026-12-20T00:00:00.000Z", lowestSell: 9, medianSell: 11, highestBuy: 7, sellCount: 6, buyCount: 2 }],
    },
    farm: {
      gameItemName: "Serration",
      tradable: true,
      sources: [{ location: "Earth/E Prime (Exterminate)", chance: 10, expectedRuns: 10, runs90: 22, isRelic: false }],
      notes: ["Drop chances come from the community game data."],
    },
  });

/** Text of the <dd> that follows a <dt> label. */
function stat(container: HTMLElement, label: string): string | null {
  return within(container).getByText(label).nextElementSibling?.textContent ?? null;
}

const ready = (handlers: Parameters<typeof mockApi>[0] = {}) =>
  mockApi({
    "GET /api/account": () => ok(DISCONNECTED),
    "GET /api/market/status": () => ok(READY_STATUS),
    "GET /api/market/watchlist": () => ok([]),
    "GET /api/market/search": (request) =>
      ok(request.query.get("q") === "serr" ? { items: [SERRATION], total: 1 } : { items: [SERRATION, BRATON_SET], total: 2 }),
    ...handlers,
  });

describe("market formatting", () => {
  it("formats Platinum, durations and variants from the URL", () => {
    expect(formatPlatinum(null)).toBe("—");
    expect(formatPlatinum(10.25)).toBe("10.3 p");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(90)).toBe("1.5 h");
    expect(formatDuration(900)).toBe("15 h");
    expect(parseVariant("10", null)).toEqual({ rank: 10, subtype: null });
    expect(parseVariant(null, "radiant")).toEqual({ rank: null, subtype: "radiant" });
    expect(parseVariant("abc", "Bad Value")).toBeNull();
    expect(parseVariant("10", "atragraph")).toEqual({ rank: 10, subtype: "atragraph" });
    expect(variantLabel({ rank: 10, subtype: "atragraph" })).toBe("Atragraph · Rank 10");
    expect(variantLabel({ rank: null, subtype: null })).toBe("Any");
  });
});

describe("Market page", () => {
  it("offers to download the item list first", async () => {
    let status = EMPTY_STATUS;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/market/status": () => ok(status),
      "GET /api/market/watchlist": () => ok([]),
      "GET /api/market/search": () => ok({ items: [SERRATION], total: 1 }),
      "POST /api/market/items/refresh": () => {
        status = READY_STATUS;
        return ok(status);
      },
    });
    renderApp("/market");

    expect(await screen.findByRole("heading", { name: "No market item list yet" })).toBeTruthy();
    expect(screen.getByText("Sample market attribution.")).toBeTruthy();
    // Nothing reaches warframe.market until asked.
    expect(api.calls().filter((request) => request.path !== "/api/market/status" && request.path !== "/api/account")).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: "Download item list" }));

    expect(await screen.findByRole("list", { name: "Market results" })).toBeTruthy();
    expect(screen.getByText("2 tradable items")).toBeTruthy();
  });

  it("searches the local list with a debounce", async () => {
    const api = ready();
    renderApp("/market");

    await screen.findByText("2 items");
    await userEvent.type(screen.getByLabelText("Search tradable items"), "serr");

    const results = await screen.findByRole("list", { name: "Market results" });
    await waitFor(() => expect(within(results).queryByText("Braton Prime Set")).toBeNull());
    const searches = api.calls().filter((request) => request.path === "/api/market/search");
    expect(searches.at(-1)?.query.get("q")).toBe("serr");
    expect(searches.some((request) => request.query.get("q") === "se")).toBe(false);
    expect(api.calls().some((request) => request.path.startsWith("/api/market/item/"))).toBe(false);
  });

  it("shows listings, history and a farm-versus-buy estimate, and switches rank", async () => {
    const api = ready({
      "GET /api/market/item/serration": (request) => ok(SERRATION_VIEW(Number(request.query.get("rank") ?? "0"))),
    });
    renderApp("/market?item=serration");

    expect(await screen.findByRole("heading", { name: "Serration", level: 2 })).toBeTruthy();
    const sellers = screen.getByRole("region", { name: "Sellers (asks)" });
    expect(stat(sellers, "Lowest ask")).toBe("9 p");
    expect(stat(sellers, "Median of best 5")).toBe("11 p");
    expect(stat(screen.getByRole("region", { name: "Buyers (bids)" }), "Highest bid")).toBe("7 p");
    expect(screen.getByText(/not completed trades/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Reported closed orders" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your listing snapshots" })).toBeTruthy();
    expect(screen.getByRole("table", { name: /Reported closed orders by day/ })).toBeTruthy();
    // The weekly summary covers calendar days, so the 20-day-old entry is left out.
    expect(stat(document.body, "Reported sales, last 7 days")).toBe("55");
    expect(stat(document.body, "Median, last 7 days")).toBe("11.5 p");

    // 10 expected runs × 5 minutes = 50 minutes; 22 runs × 5 = 110 minutes. Typical ask 11 p.
    expect(screen.getByText("50 min")).toBeTruthy();
    expect(screen.getByText("1.8 h")).toBeTruthy();
    expect(screen.getByText(/roughly 13.2 p per hour saved/)).toBeTruthy();
    const minutes = screen.getByLabelText("Minutes per run");
    await userEvent.clear(minutes);
    await userEvent.type(minutes, "12");
    expect(await screen.findByText("2 h")).toBeTruthy();
    await userEvent.clear(minutes);
    expect(screen.getByRole("alert").textContent).toMatch(/between 1 and 180/);

    await userEvent.selectOptions(screen.getByLabelText("Variant"), "rank:10");
    await waitFor(() => expect(stat(screen.getByRole("region", { name: "Sellers (asks)" }), "Lowest ask")).toBe("40 p"));
    expect(api.calls().some((request) => request.path === "/api/market/item/serration" && request.query.get("rank") === "10")).toBe(true);
  });

  it("explains upstream failures with a retry", async () => {
    ready({
      "GET /api/market/item/serration": () => ({
        status: 503,
        body: { success: false, message: "warframe.market asked this app to slow down. Try again in 45 seconds." },
      }),
    });
    renderApp("/market?item=serration");

    expect(await screen.findByText(/asked this app to slow down/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Try again|Retry/ })).toBeTruthy();
  });

  it("compares a set with its parts only when asked", async () => {
    const comparison: SetComparison = {
      set: { slug: "braton_prime_set", name: "Braton Prime Set", quantity: 1, medianOfBest: 52.5, best: 50, sampleSize: 2 },
      parts: [
        { slug: "braton_prime_receiver", name: "Braton Prime Receiver", quantity: 1, medianOfBest: 21, best: 20, sampleSize: 2 },
        { slug: "braton_prime_barrel", name: "Braton Prime Barrel", quantity: 2, medianOfBest: 15, best: 15, sampleSize: 1 },
      ],
      partsTotal: 51,
      fetchedAt: "2026-12-20T00:00:00.000Z",
    };
    const api = ready({
      "GET /api/market/item/braton_prime_set": () => ok(view(BRATON_SET)),
      "GET /api/market/item/braton_prime_set/set": () => ok(comparison),
    });
    renderApp("/market?item=braton_prime_set");

    await screen.findByRole("heading", { name: "Braton Prime Set", level: 2 });
    expect(screen.getByText("Sample note.")).toBeTruthy();
    expect(api.calls().some((request) => request.path.endsWith("/set"))).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Compare set with parts" }));

    expect(await screen.findByText("51 p")).toBeTruthy();
    expect(screen.getByText(/parts separately is about 1.5 p cheaper/)).toBeTruthy();
  });

  it("adds to the watchlist with a target price, refreshes and removes", async () => {
    let watchlist: WatchlistItem[] = [];
    const api = ready({
      "GET /api/market/item/serration": () => ok(SERRATION_VIEW(0)),
      "GET /api/market/watchlist": () => ok(watchlist),
      "PUT /api/market/watchlist": (request) => {
        const body = JSON.parse(request.body ?? "{}") as { targetPrice: number | null };
        const entry = { slug: "serration", rank: 0, subtype: null, targetPrice: body.targetPrice, createdAt: "2026-12-20T00:00:00.000Z" };
        watchlist = [{ ...entry, item: SERRATION, latest: null, atTarget: false }];
        return ok(entry);
      },
      "POST /api/market/watchlist/refresh": () => {
        watchlist = watchlist.map((entry) => ({
          ...entry,
          latest: { capturedAt: new Date().toISOString(), lowestSell: 9, medianSell: 11, highestBuy: 7, sellCount: 6, buyCount: 2 },
          atTarget: true,
        }));
        return ok({ refreshed: 1, failed: 0, skipped: 0 });
      },
      "DELETE /api/market/watchlist/serration": () => {
        watchlist = [];
        return ok({ removed: "serration" });
      },
    });
    renderApp("/market?item=serration");

    await screen.findByRole("heading", { name: "Serration", level: 2 });
    expect(await screen.findByText(/Nothing watched yet/)).toBeTruthy();

    await userEvent.type(screen.getByLabelText("Target price (optional)"), "12");
    await userEvent.click(screen.getByRole("button", { name: "Watch Serration" }));

    const watched = await screen.findByRole("list", { name: "Watched items" });
    expect(within(watched).getByText(/No price yet/)).toBeTruthy();
    const put = api.calls().find((request) => request.method === "PUT" && request.path === "/api/market/watchlist");
    expect(JSON.parse(put?.body ?? "{}")).toEqual({ slug: "serration", rank: 0, subtype: null, targetPrice: 12 });

    await userEvent.click(screen.getByRole("button", { name: "Refresh prices" }));
    expect(await screen.findByText("At or below target")).toBeTruthy();
    expect(screen.getByText("Updated 1.")).toBeTruthy();
    expect(screen.getByText(/no background alerts/)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Stop watching Serration" }));
    expect(await screen.findByText(/Nothing watched yet/)).toBeTruthy();
  });

  it("saves the platform used for prices", async () => {
    const api = ready({
      "PUT /api/market/preferences": (request) => ok({ platform: "xbox", crossplay: true, ...JSON.parse(request.body ?? "{}") }),
    });
    renderApp("/market");

    await userEvent.selectOptions(await screen.findByLabelText("Platform"), "xbox");

    await waitFor(() =>
      expect(api.calls().some((request) => request.method === "PUT" && request.body === JSON.stringify({ platform: "xbox" }))).toBe(true)
    );
    await waitFor(() => expect((screen.getByLabelText("Platform") as HTMLSelectElement).value).toBe("xbox"));
  });
});
