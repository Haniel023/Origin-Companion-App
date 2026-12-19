import type { MasteryItem, MasteryView, ProgressionSources, QuestLogView, StarChartView } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { connectedState, DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";

/** Synthetic progression data for tests; not real game or account data. */
const SOURCES: ProgressionSources = {
  profileConnected: true,
  profileConfirmedAt: "2026-12-19T00:00:00.000Z",
  gameDataAvailable: true,
  gameDataFetchedAt: "2026-12-19T00:00:00.000Z",
};
const NO_DATA: ProgressionSources = { ...SOURCES, profileConnected: false, profileConfirmedAt: null, gameDataAvailable: false, gameDataFetchedAt: null };

/** The stat card with the given title. */
const statCard = (title: string) =>
  screen
    .getAllByText(title)
    .map((element) => element.closest("[data-slot=card]"))
    .find((card) => card?.querySelector(".stat-value")) as HTMLElement;

const masteryItem = (overrides: Partial<MasteryItem>): MasteryItem => ({
  uniqueName: "/Lotus/Sample",
  name: "Sample",
  category: "Primary",
  type: "Rifle",
  detail: null,
  isPrime: false,
  vaulted: null,
  masteryReq: 0,
  maxRank: 30,
  pointsPerRank: 100,
  xp: null,
  rank: null,
  rankVerifiedUpTo: 30,
  status: "not-recorded",
  evidence: "unknown",
  manual: null,
  points: 0,
  maxPoints: 3_000,
  ...overrides,
});

const MASTERY: MasteryView = {
  sources: SOURCES,
  totals: { items: 3, mastered: 1, inProgress: 1, notRecorded: 1 },
  categories: [
    { category: "Primary", total: 2, mastered: 1, inProgress: 0 },
    { category: "Warframes", total: 1, mastered: 0, inProgress: 1 },
  ],
  points: { equipment: 4_000, equipmentMax: 12_000, intrinsics: 15_000, junctions: 1_000 },
  rank: { current: 12, currentLabel: "MR 12", nextLabel: "MR 13", currentThreshold: 360_000, nextThreshold: 422_500 },
  untrackedXpItems: 2,
  items: [
    masteryItem({ uniqueName: "/A", name: "Alpha Rifle", xp: 450_000, rank: 30, status: "mastered", evidence: "confirmed", points: 3_000 }),
    masteryItem({ uniqueName: "/B", name: "Beta Frame", category: "Warframes", pointsPerRank: 200, maxPoints: 6_000, xp: 25_000, rank: 5, status: "in-progress", evidence: "confirmed", points: 1_000 }),
    masteryItem({ uniqueName: "/C", name: "Gamma Rifle" }),
  ],
};

const node = (tag: string, name: string, normal: boolean, steelPath: boolean) => ({
  tag,
  name,
  missionType: "Exterminate",
  faction: "Grineer",
  enemyLevel: "1–3",
  masteryReq: 0,
  normal: { status: normal ? ("complete" as const) : ("not-recorded" as const), completes: normal ? 2 : null, evidence: normal ? ("confirmed" as const) : ("unknown" as const), manual: null },
  steelPath: { status: steelPath ? ("complete" as const) : ("not-recorded" as const), completes: steelPath ? 1 : null, evidence: steelPath ? ("confirmed" as const) : ("unknown" as const), manual: null },
});

const STAR_CHART: StarChartView = {
  sources: SOURCES,
  regions: [
    {
      name: "Earth",
      nodes: [node("SolNode27", "E Prime", true, true), node("SolNode63", "Mantle", true, false), node("SolNode85", "Gaia", false, false)],
      normal: { complete: 2, total: 3 },
      steelPath: { complete: 1, total: 3 },
    },
  ],
  totals: { nodes: 3, normal: 2, steelPath: 1 },
  junctions: { normal: [{ tag: "EarthToVenusJunction", label: "Earth → Venus" }], steelPath: [], knownTotal: 13 },
  otherMissions: [{ label: "Railjack", completed: 2 }],
  unmappedTags: 1,
  unexpectedTiers: [],
};

const QUESTS: QuestLogView = {
  sources: SOURCES,
  quests: [{ uniqueName: "/Q/Sample", name: "Sample Quest", description: "A secret twist.", status: null, updatedAt: null }],
  totals: { quests: 1, complete: 0, inProgress: 0, untracked: 1 },
};

describe("Mastery page", () => {
  it("asks for game data before showing the checklist", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/progression/mastery": () => ok({ ...MASTERY, sources: NO_DATA, items: [] }),
    });
    renderApp("/mastery");

    expect(await screen.findByRole("heading", { name: "Game data needed" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the Codex" }).getAttribute("href")).toBe("/codex");
  });

  it("summarizes mastery, filters the checklist and records corrections", async () => {
    let view = MASTERY;
    const api = mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/progression/mastery": () => ok(view),
      "PUT /api/progression/manual": (request) => {
        const body = JSON.parse(request.body ?? "{}");
        view = {
          ...view,
          items: view.items.map((entry) =>
            entry.uniqueName === body.key ? { ...entry, status: "mastered", evidence: "manual", manual: body.status } : entry
          ),
        };
        return ok({ ...body, updatedAt: "2026-12-19T00:00:00.000Z" });
      },
    });
    renderApp("/mastery");

    expect(await screen.findByText("1 / 3")).toBeTruthy();
    expect(within(statCard("Mastery Rank")).getByText("MR 12")).toBeTruthy();
    expect(screen.getByText(/at least 20,000/)).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText("Status"), "not-recorded");
    const list = screen.getByRole("list", { name: "Masterable items" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(within(list).getByText("Gamma Rifle")).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText("Correction for Gamma Rifle"), "mastered");

    await waitFor(() => {
      const put = api.calls().find((request) => request.method === "PUT");
      expect(JSON.parse(put?.body ?? "{}")).toEqual({ kind: "item", key: "/C", status: "mastered" });
    });
    // Refetched after the change: the filtered list no longer contains it.
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Masterable items" })).queryByText("Gamma Rifle")).toBeNull());
  });
});

describe("Star Chart page", () => {
  it("switches between normal and Steel Path progress", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/progression/star-chart": () => ok(STAR_CHART),
      "PUT /api/progression/manual": (request) => ok({ ...JSON.parse(request.body ?? "{}"), updatedAt: "2026-12-19T00:00:00.000Z" }),
    });
    renderApp("/star-chart");

    await screen.findByText("Nodes complete");
    expect(within(statCard("Nodes complete")).getByText("2 / 3")).toBeTruthy();
    expect(within(statCard("Junctions")).getByText("1 / 13")).toBeTruthy();
    expect(screen.queryByText("Steel Path mapping is unverified")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Steel Path" }));
    expect(screen.getByRole("button", { name: "Steel Path" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Steel Path mapping is unverified")).toBeTruthy();
    expect(within(statCard("Junctions")).getByText("0 / 13")).toBeTruthy();
    expect(within(statCard("Nodes complete")).getByText("1 / 3")).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText("Correction for Gaia (Steel Path)"), "complete");
    await waitFor(() => {
      const put = api.calls().find((request) => request.method === "PUT");
      expect(JSON.parse(put?.body ?? "{}")).toEqual({ kind: "node-steel-path", key: "SolNode85", status: "complete" });
    });
  });

  it("keeps quest descriptions hidden until asked and saves quest status", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/progression/star-chart": () => ok(STAR_CHART),
      "GET /api/progression/quests": () => ok(QUESTS),
      "PUT /api/progression/manual": (request) => ok({ ...JSON.parse(request.body ?? "{}"), updatedAt: "2026-12-19T00:00:00.000Z" }),
    });
    renderApp("/star-chart");

    await userEvent.click(await screen.findByRole("tab", { name: "Quests" }));
    expect(await screen.findByText("Sample Quest")).toBeTruthy();
    expect(screen.queryByText("A secret twist.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /Show description of Sample Quest/ }));
    expect(screen.getByText("A secret twist.")).toBeTruthy();

    await userEvent.selectOptions(screen.getByLabelText("Status of Sample Quest"), "in-progress");
    await waitFor(() => {
      const put = api.calls().find((request) => request.method === "PUT");
      expect(JSON.parse(put?.body ?? "{}")).toEqual({ kind: "quest", key: "/Q/Sample", status: "in-progress" });
    });
  });
});

describe("Settings", () => {
  it("clears manual progress after confirmation", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "DELETE /api/progression/manual": () => ok({ removed: 3 }),
    });
    renderApp("/settings");

    await userEvent.click(await screen.findByRole("button", { name: "Clear manual progress…" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Clear entries" }));

    expect(await screen.findByText("Cleared 3 manual entries.")).toBeTruthy();
    expect(api.calls().filter((request) => request.method === "DELETE")).toHaveLength(1);
  });
});
