import type { ActivityAccess, WorldHighlight, WorldStateView } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";
import { accessBadge, formatTimeLeft } from "./world-state-format";

/** Synthetic world state for tests, timed relative to now. */
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const MET: ActivityAccess = { state: "met", label: "Unlocked: The War Within done", objectiveId: "quest-war-within" };
const UNTRACKED: ActivityAccess = { state: "untracked", label: "No requirement tracked", objectiveId: null };

const highlight = (id: string, kind: WorldHighlight["kind"], title: string): WorldHighlight => ({
  id,
  kind,
  title,
  detail: `${title} detail`,
  expiry: inMinutes(90),
  timing: "ends",
  access: UNTRACKED,
  section: "alerts",
});

function view(overrides: Partial<WorldStateView> = {}): WorldStateView {
  return {
    available: true,
    platform: "pc",
    fetchedAt: inMinutes(-1),
    sourceTimestamp: inMinutes(-3),
    stale: false,
    lastError: null,
    nextRefreshAllowedAt: null,
    attribution: "Sample world state attribution.",
    sourceUrl: "https://docs.example.test",
    highlights: [
      highlight("alert:1", "limited", "Gift From The Lotus"),
      highlight("baro", "limited", "Baro Ki'Teer arrives soon"),
      highlight("circuit", "weekly", "Circuit: Saryn, Vauban, Nova"),
      highlight("sortie", "daily", "Sortie: Tyl Regor"),
      highlight("nightwave", "rotation", "Nightwave: 3 challenges"),
    ],
    fissures: [
      { id: "f1", node: "Hepit (Void)", missionType: "Capture", enemy: "Orokin", tier: "Lith", tierNum: 1, steelPath: false, voidStorm: false, expiry: inMinutes(40) },
      { id: "f2", node: "Ukko (Void)", missionType: "Capture", enemy: "Orokin", tier: "Axi", tierNum: 4, steelPath: true, voidStorm: false, expiry: inMinutes(125) },
    ],
    sortie: {
      boss: "Tyl Regor",
      faction: "Grineer",
      expiry: inMinutes(300),
      missions: [{ node: "Stephano (Uranus)", missionType: "Defense", modifier: "Radiation Pockets", modifierDescription: null }],
      access: MET,
    },
    archonHunt: { hidden: true, boss: null, expiry: inMinutes(3000), missions: [], access: { state: "unknown", label: "Needs The New War; not confirmed yet", objectiveId: "quest-new-war" } },
    nightwave: {
      season: 18,
      expiry: inMinutes(100_000),
      challenges: [{ id: "c1", title: "Meltdown", description: "Kill 150 Enemies with Corrosive Damage", reputation: 1000, kind: "daily", expiry: inMinutes(600) }],
    },
    voidTrader: { character: "Baro Ki'Teer", location: "Kronia Relay (Saturn)", activation: inMinutes(1560), expiry: inMinutes(4440), active: false, inventory: [] },
    steelPath: {
      current: { name: "Rifle Riven Mod", cost: 75 },
      expiry: inMinutes(4000),
      upcoming: [{ name: "Shotgun Riven Mod", cost: 75 }],
      access: { state: "met", label: "Unlocked: every Star Chart node done", objectiveId: "star-chart-complete" },
    },
    cycles: [
      { id: "cetus", location: "Plains of Eidolon", state: "night", expiry: inMinutes(40), projected: true, access: UNTRACKED },
      { id: "zariman", location: "Zariman", state: "corpus", expiry: inMinutes(60), projected: false, access: { state: "unmet", label: "Needs Angels of the Zariman", objectiveId: "quest-angels-zariman" } },
    ],
    circuit: { normal: ["Saryn", "Vauban", "Nova"], steelPath: ["Dera", "Cestra"], access: MET },
    alerts: [{ id: "a1", title: "Gift From The Lotus", node: "Olympus (Mars)", missionType: "Disruption", faction: "Grineer", rewards: ["Forma Umbra"], expiry: inMinutes(2000) }],
    events: [],
    invasions: [{ id: "i1", node: "Naamah (Europa)", description: "Grineer Offensive", attackerRewards: ["Forma Blueprint"], defenderRewards: ["3× Fieldron"], completion: 42.3 }],
    unavailable: ["Arbitration"],
    ...overrides,
  };
}

const mockWorld = (current: () => WorldStateView, extra: Parameters<typeof mockApi>[0] = {}) =>
  mockApi({
    "GET /api/account": () => ok(DISCONNECTED),
    "GET /api/world-state": () => ok(current()),
    ...extra,
  });

describe("world state formatting", () => {
  it("formats time left and access", () => {
    const now = Date.parse("2026-12-24T12:00:00.000Z");
    const at = (minutes: number) => new Date(now + minutes * 60_000).toISOString();
    expect(formatTimeLeft(at(-1), now)).toBe("ended");
    expect(formatTimeLeft(at(0.5), now)).toBe("under 1m");
    expect(formatTimeLeft(at(8), now)).toBe("8m");
    expect(formatTimeLeft(at(120), now)).toBe("2h");
    expect(formatTimeLeft(at(192), now)).toBe("3h 12m");
    expect(formatTimeLeft(at(3 * 1440 + 60), now)).toBe("3d 1h");
    expect(accessBadge(UNTRACKED)).toBeNull();
    expect(accessBadge(MET)?.label).toBe("Unlocked");
  });
});

describe("World State page", () => {
  it("shows what is relevant now and every section", async () => {
    mockWorld(() => view());
    renderApp("/world-state");

    const relevant = await screen.findByRole("list", { name: "Relevant now" });
    expect(within(relevant).getAllByRole("listitem")).toHaveLength(5);
    expect(within(relevant).getAllByText("Limited time")).toHaveLength(2);
    expect(screen.getByText("Current")).toBeTruthy();
    expect(screen.getByText(/Sample world state attribution\./)).toBeTruthy();
    expect(screen.getByText(/Not in the current data: Arbitration/)).toBeTruthy();

    // Steel Path is unlocked, so its fissures show first.
    const fissures = screen.getByRole("region", { name: "Void Fissures" });
    expect(within(fissures).getByRole("tab", { name: "Steel Path (1)", selected: true })).toBeTruthy();
    expect(within(fissures).getByText("Ukko (Void) · Orokin")).toBeTruthy();
    expect(within(fissures).getByText(/^2h [45]m$/)).toBeTruthy();
    await userEvent.click(within(fissures).getByRole("tab", { name: "Normal (1)" }));
    expect(within(fissures).getByText("Hepit (Void) · Orokin")).toBeTruthy();

    const sortie = screen.getByRole("region", { name: "Sortie · Tyl Regor" });
    expect(within(sortie).getByText("Unlocked")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Weekly story activity" })).getByText(/Hidden by your spoiler setting/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Baro Ki'Teer" })).getByText(/Starts in 1d 2h/)).toBeTruthy();
    const cycles = screen.getByRole("region", { name: "Open-world cycles" });
    expect(within(cycles).getByText(/estimated/)).toBeTruthy();
    expect(within(cycles).getByText("Needs Angels of the Zariman")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "The Circuit" })).getByText("Saryn, Vauban, Nova")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Steel Path Honors" })).getByText("Rifle Riven Mod")).toBeTruthy();
  });

  it("warns when the data is behind and keeps showing the last copy", async () => {
    mockWorld(() => view({ stale: true, lastError: "The world state service answered with HTTP 502." }));
    renderApp("/world-state");

    expect(await screen.findByText("The world state may be out of date")).toBeTruthy();
    expect(screen.getByText(/HTTP 502\. Showing the last copy that loaded\./)).toBeTruthy();
    expect(screen.getByText("Behind")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Void Fissures" })).toBeTruthy();
  });

  it("explains when nothing could be loaded", async () => {
    mockWorld(() => view({ available: false, lastError: "The world state service could not be reached.", fetchedAt: null, sourceTimestamp: null }));
    renderApp("/world-state");

    expect(await screen.findByRole("heading", { name: "World state unavailable" })).toBeTruthy();
    expect(screen.getAllByText("The world state service could not be reached.").length).toBeGreaterThan(0);
  });

  it("checks now on request, at most once a minute", async () => {
    let current = view({ nextRefreshAllowedAt: null });
    const api = mockWorld(() => current, {
      "POST /api/world-state/refresh": () => {
        current = view({ nextRefreshAllowedAt: inMinutes(1), fetchedAt: new Date().toISOString() });
        return ok(current);
      },
    });
    renderApp("/world-state");

    const button = await screen.findByRole("button", { name: "Check now" });
    await userEvent.click(button);

    await waitFor(() => expect(screen.getByRole("button", { name: "Check now" })).toHaveProperty("disabled", true));
    expect(api.calls().filter((request) => request.method === "POST")).toHaveLength(1);
  });
});

describe("Overview live activities", () => {
  it("shows the top four highlights with a link to the page", async () => {
    mockWorld(() => view(), {
      "GET /api/planner/roadmap": () => ({ status: 503, body: { success: false, message: "Not needed" } }),
      "GET /api/planner/session": () => ({ status: 503, body: { success: false, message: "Not needed" } }),
    });
    renderApp("/");

    const list = await screen.findByRole("list", { name: "Relevant now" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list).queryByText("Nightwave: 3 challenges")).toBeNull();
    expect(screen.getByRole("link", { name: /All activities/ }).getAttribute("href")).toBe("/world-state");
  });
});
