import type { CodexItemDetail, CodexItemSummary, GameDataStatus } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";
import { codexItemPath, formatChance } from "./codex-labels";

/** Synthetic game data for tests. */
const EMPTY_STATUS: GameDataStatus = {
  available: false,
  itemCount: 0,
  fetchedAt: null,
  sourceRef: null,
  sourceUpdatedAt: null,
  referenceRef: null,
  stale: false,
  refreshing: false,
  lastError: null,
  nextRefreshAllowedAt: null,
  categories: [],
  attribution: "Sample attribution text.",
};

const READY_STATUS: GameDataStatus = {
  ...EMPTY_STATUS,
  available: true,
  itemCount: 3,
  fetchedAt: "2026-12-18T00:00:00.000Z",
  sourceRef: "abcdef1234567890",
  categories: [
    { category: "Mods", count: 2 },
    { category: "Warframes", count: 1 },
  ],
};

const summary = (overrides: Partial<CodexItemSummary>): CodexItemSummary => ({
  uniqueName: "/Lotus/Sample",
  name: "Sample",
  category: "Mods",
  type: null,
  detail: null,
  masteryReq: null,
  masterable: false,
  tradable: true,
  isPrime: false,
  vaulted: null,
  ...overrides,
});

const SERRATION = summary({ uniqueName: "/Lotus/Mods/Serration", name: "Serration", detail: "Max rank 10" });
const SERRATION_STARTER = summary({
  uniqueName: "/Lotus/Mods/Beginner/Serration",
  name: "Serration",
  detail: "Max rank 3 · Beginner variant",
});

const SERRATION_DETAIL: CodexItemDetail = {
  ...SERRATION,
  description: "Increases rifle damage.",
  maxRank: 10,
  releaseDate: null,
  wikiUrl: "https://wiki.warframe.com/w/Serration",
  stats: [{ label: "Polarity", value: "Madurai" }],
  abilities: [],
  maxRankEffects: ["+165% Damage"],
  drops: [{ location: "Sample Enemy", chance: 2.5, rarity: "Uncommon" }],
  totalDrops: 30,
  components: [],
  relicRewards: [],
  usedIn: [],
  source: { name: "WFCD warframe-items", ref: "abcdef1234567890", fetchedAt: "2026-12-18T00:00:00.000Z" },
};

describe("Codex", () => {
  it("offers a download when no game data is stored", async () => {
    let status = EMPTY_STATUS;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/codex/status": () => ok(status),
      "POST /api/codex/refresh": () => {
        status = { ...EMPTY_STATUS, refreshing: true };
        return ok(status, 202);
      },
    });
    renderApp("/codex");

    expect(await screen.findByRole("heading", { name: "No game data yet" })).toBeTruthy();
    expect(screen.getByText(/Sample attribution text\./)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Download game data" }));

    expect(await screen.findByRole("button", { name: "Downloading…" })).toHaveProperty("disabled", true);
    expect(api.calls().filter((request) => request.method === "POST")).toHaveLength(1);
  });

  it("searches with the category filter and tells same-named entries apart", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/codex/status": () => ok(READY_STATUS),
      "GET /api/codex/search": (request) =>
        ok(
          request.query.get("q") === "serr"
            ? { items: [SERRATION, SERRATION_STARTER], total: 2 }
            : { items: [], total: 0 }
        ),
    });
    renderApp("/codex");

    expect(await screen.findByText("0 results")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Category"), "Mods");
    await userEvent.type(screen.getByLabelText("Search items"), "serr");

    const results = await screen.findByRole("list", { name: "Results" });
    expect(within(results).getByText("Mods · Max rank 10")).toBeTruthy();
    expect(within(results).getByText("Mods · Max rank 3 · Beginner variant")).toBeTruthy();

    // Debounced: the server sees the full term, not each keystroke.
    const searches = api.calls().filter((request) => request.path === "/api/codex/search");
    const last = searches.at(-1);
    expect(last?.query.get("q")).toBe("serr");
    expect(last?.query.get("category")).toBe("Mods");
    expect(searches.some((request) => request.query.get("q") === "se")).toBe(false);
  });

  it("shows an item's stats, drops and source", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/codex/status": () => ok(READY_STATUS),
      "GET /api/codex/search": () => ok({ items: [SERRATION], total: 1 }),
      "GET /api/codex/item": (request) =>
        request.query.get("id") === SERRATION.uniqueName ? ok(SERRATION_DETAIL) : { status: 404, body: { success: false, message: "Not found" } },
    });
    renderApp(codexItemPath(SERRATION.uniqueName));

    expect(await screen.findByRole("heading", { name: "Serration", level: 2 })).toBeTruthy();
    expect(screen.getByText("+165% Damage")).toBeTruthy();
    expect(screen.getByText("Sample Enemy")).toBeTruthy();
    expect(screen.getByText("Showing the 1 best of 30 locations.")).toBeTruthy();
    expect(screen.getByText(/Source: WFCD warframe-items @ abcdef1/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open on the Warframe Wiki/ }).getAttribute("rel")).toContain("noopener");
  });

  it("explains a failed item lookup and offers a retry", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/codex/status": () => ok(READY_STATUS),
      "GET /api/codex/search": () => ok({ items: [], total: 0 }),
      "GET /api/codex/item": () => ({ status: 404, body: { success: false, message: "No Codex entry for that identifier." } }),
    });
    renderApp(codexItemPath("/Lotus/Missing"));

    await waitFor(() => expect(screen.getByText("No Codex entry for that identifier.")).toBeTruthy());
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("Codex labels", () => {
  it("formats drop chances", () => {
    expect(formatChance(null)).toBe("—");
    expect(formatChance(0.5)).toBe("0.50%");
    expect(formatChance(12.345)).toBe("12.35%");
    expect(formatChance(25)).toBe("25%");
  });
});
