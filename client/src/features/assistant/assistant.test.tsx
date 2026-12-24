import type { PlannedObjective, RoadmapView, SessionPlan } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { readSessionPreferences, useSessionStore } from "@/stores/session-store";
import { connectedState, DISCONNECTED, PROFILE_VIEW } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";

const card = (title: string) => screen.getByRole("heading", { name: title, level: 2 }).closest("[data-slot=card]") as HTMLElement;
const topLevelItems = (list: HTMLElement) => list.querySelectorAll(":scope > li");

/** Synthetic planner data for tests; not real recommendations. */
const objective = (overrides: Partial<PlannedObjective> & Pick<PlannedObjective, "id" | "title">): PlannedObjective => ({
  tracks: ["economy"],
  why: `Why ${overrides.title}.`,
  how: [`Step for ${overrides.title}`],
  status: "actionable",
  completion: { label: `${overrides.title} done`, state: "unknown", evidence: "unknown", detail: null, objectiveId: null },
  prerequisites: [],
  verification: [],
  effort: { minHours: 1, maxHours: 2 },
  impact: 6,
  alternatives: [],
  requires: [],
  unlocks: [],
  sources: [],
  spoilerLevel: 0,
  masked: false,
  score: 60,
  drivers: [],
  explanation: ["Impact 6/10."],
  manual: null,
  generated: false,
  ...overrides,
});

const ROADMAP: RoadmapView = {
  sources: { profileConnected: true, profileConfirmedAt: "2026-12-19T00:00:00.000Z", gameDataAvailable: true, gameDataFetchedAt: "2026-12-19T00:00:00.000Z" },
  preferences: { goals: [], hideSpoilers: true },
  objectives: [
    objective({
      id: "alpha",
      title: "Alpha objective",
      prerequisites: [{ label: "Mastery Rank 2", state: "met", evidence: "confirmed", detail: "MR 12 recorded", objectiveId: null }],
      alternatives: [
        { kind: "farm", label: "Grind it", detail: "Takes a while." },
        { kind: "trade", label: "Buy it", detail: "Check prices first." },
      ],
    }),
    objective({ id: "beta", title: "Beta objective", effort: { minHours: 0.5, maxHours: 1 } }),
  ],
  recommended: ["alpha", "beta"],
  tracks: [{ track: "economy", label: "Economy", total: 2, completed: 0, actionable: 2, blocked: 0, objectives: ["alpha", "beta"] }],
  verificationTasks: [],
  weights: { impact: 3.5, readiness: 2.5, goal: 2, urgency: 1, ease: 1 },
};

const plan = (minutes: SessionPlan["minutes"], focus: SessionPlan["focus"]): SessionPlan => ({
  minutes,
  focus,
  steps: [
    {
      objectiveId: "beta",
      title: "Beta objective",
      tracks: ["economy"],
      kind: "complete",
      minutes: 60,
      estimate: { minMinutes: 30, maxMinutes: 60 },
      reasons: [focus === "platinum" ? "Prime parts can be traded." : "Ranked #2 of your ready objectives (score 60)."],
      how: ["Step for Beta objective"],
      masked: false,
    },
    {
      objectiveId: "alpha",
      title: "Alpha objective",
      tracks: ["economy"],
      kind: "progress",
      minutes: minutes - 60,
      estimate: { minMinutes: 60, maxMinutes: 120 },
      reasons: ["Takes 1 h–2 h in total, so this session makes progress on it."],
      how: [],
      masked: false,
    },
  ].filter((step) => step.minutes > 0) as SessionPlan["steps"],
  plannedMinutes: minutes,
  bufferMinutes: 0,
  skipped: [{ objectiveId: "gamma", title: "Gamma objective", reason: "Needs Alpha objective first." }],
  notes: ["Times are estimates for a typical player, not promises."],
  sources: ROADMAP.sources,
});

beforeEach(() => {
  useSessionStore.setState({ minutes: 60, focus: "balanced" });
});

describe("Assistant", () => {
  it("explains the next step and offers other options", async () => {
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
      "GET /api/planner/session": (request) => ok(plan(Number(request.query.get("minutes")) as 60, "balanced")),
    });
    renderApp("/assistant");

    expect(await screen.findByRole("heading", { name: "Alpha objective", level: 3 })).toBeTruthy();
    expect(screen.getByText("Why Alpha objective.")).toBeTruthy();
    expect(screen.getByText("Step for Alpha objective")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "What it needs" })).getByText("Mastery Rank 2")).toBeTruthy();
    expect(screen.getByText("Farm:", { exact: false })).toBeTruthy();
    expect(screen.getByText("Trade:", { exact: false })).toBeTruthy();
    expect(screen.getByText("No goals set")).toBeTruthy();

    await userEvent.click(within(screen.getByRole("list", { name: "Other options" })).getByRole("button", { name: /Beta objective/ }));
    expect(within(card("Next step")).getByRole("heading", { name: "Beta objective", level: 3 })).toBeTruthy();
  });

  it("plans a session for the chosen length and focus and remembers them", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
      "GET /api/planner/session": (request) =>
        ok(plan(Number(request.query.get("minutes")) as SessionPlan["minutes"], request.query.get("focus") as SessionPlan["focus"])),
    });
    renderApp("/assistant");

    const steps = await screen.findByRole("list", { name: "Session steps" });
    expect(topLevelItems(steps)).toHaveLength(1);
    const first = api.calls().find((request) => request.path === "/api/planner/session");
    expect(Object.fromEntries(first?.query ?? [])).toEqual({ minutes: "60", focus: "balanced" });

    await userEvent.click(screen.getByRole("button", { name: "2 h" }));
    await userEvent.click(screen.getByRole("button", { name: "Platinum" }));
    expect(screen.getByRole("button", { name: "Platinum" }).getAttribute("aria-pressed")).toBe("true");

    await waitFor(() => expect(screen.getByText("Prime parts can be traded.")).toBeTruthy());
    expect(topLevelItems(screen.getByRole("list", { name: "Session steps" }))).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem("origin-companion:session") ?? "null")).toEqual({
      state: { minutes: 120, focus: "platinum" },
      version: 1,
    });

    await userEvent.click(screen.getByRole("checkbox", { name: "Done this session: Beta objective" }));
    expect(screen.getByText("1 of 2 done")).toBeTruthy();
    expect(screen.getByText("Left out of this session (1)")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Roadmap details for Beta objective" }).getAttribute("href")).toBe("/roadmap?objective=beta");
  });

  it("explains an empty plan", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/planner/roadmap": () => ok({ ...ROADMAP, recommended: [] }),
      "GET /api/planner/session": () =>
        ok({ ...plan(60, "balanced"), steps: [], plannedMinutes: 0, skipped: [], notes: ["Times are estimates.", "Nothing fits right now: every objective is done."] }),
    });
    renderApp("/assistant");

    expect(await screen.findByText("Nothing is ready right now")).toBeTruthy();
    expect(await screen.findByText("Nothing to plan")).toBeTruthy();
    expect(screen.getByText("Nothing fits right now: every objective is done.")).toBeTruthy();
  });
});

describe("Overview session plan", () => {
  it("shows the plan for the saved length and focus", async () => {
    useSessionStore.setState({ minutes: 120, focus: "platinum" });
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
      "GET /api/planner/session": () => ok(plan(120, "platinum")),
    });
    renderApp("/");

    const steps = await screen.findByRole("list", { name: "Planned steps" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("2 h · Platinum")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Plan a session/ }).getAttribute("href")).toBe("/assistant");
  });
});

describe("session preferences", () => {
  it("accept only known lengths and focuses", () => {
    expect(readSessionPreferences({ minutes: 120, focus: "story" })).toEqual({ minutes: 120, focus: "story" });
    expect(readSessionPreferences({ minutes: 45, focus: "speedrun", accountId: "x" })).toEqual({});
    expect(readSessionPreferences(null)).toEqual({});
  });
});
