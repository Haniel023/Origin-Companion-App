import type { PlannedObjective, RoadmapView, TrackSummary } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { connectedState, DISCONNECTED, PROFILE_VIEW } from "@/test/account-fixtures";
import { fail, mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";

/** Synthetic roadmap data for tests; not real recommendations. */
const driver = (factor: PlannedObjective["drivers"][number]["factor"], value: number, weight: number) => ({
  factor,
  value,
  weight,
  points: Math.round(value * weight * 10) / 10,
});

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
  sources: [{ label: "Sample source", url: "https://example.com/sample" }],
  spoilerLevel: 0,
  masked: false,
  score: 60,
  drivers: [driver("impact", 6, 3.5), driver("readiness", 10, 2.5), driver("goal", 5, 2), driver("urgency", 0, 1), driver("ease", 9, 1)],
  explanation: ["Impact 6/10.", "Every requirement is met."],
  manual: null,
  generated: false,
  ...overrides,
});

const OBJECTIVES: PlannedObjective[] = [
  objective({
    id: "alpha",
    title: "Alpha objective",
    score: 72.5,
    unlocks: ["gamma"],
    alternatives: [{ kind: "trade", label: "Buy it", detail: "Check prices first." }],
  }),
  objective({
    id: "beta",
    title: "Beta objective",
    tracks: ["mastery"],
    score: 55,
    drivers: [driver("impact", 5, 3.5), driver("readiness", 5, 2.5), driver("goal", 5, 2), driver("urgency", 0, 1), driver("ease", 8, 1)],
    prerequisites: [{ label: "Mastery Rank 2", state: "unknown", evidence: "unknown", detail: "No profile data", objectiveId: null }],
  }),
  objective({
    id: "gamma",
    title: "Gamma objective",
    status: "blocked",
    score: null,
    drivers: [],
    requires: ["alpha"],
    prerequisites: [{ label: "Alpha objective", state: "unmet", evidence: "unknown", detail: null, objectiveId: "alpha" }],
    explanation: ["Needs: Alpha objective."],
  }),
  objective({
    id: "delta",
    title: "Delta objective",
    status: "completed",
    score: null,
    drivers: [],
    completion: { label: "Marked complete", state: "met", evidence: "manual", detail: "Marked complete by you", objectiveId: null },
    manual: "complete",
    explanation: ["Marked complete by you"],
  }),
  objective({ id: "epsilon", title: "Epsilon objective", status: "dismissed", score: null, drivers: [], manual: "dismissed" }),
];

const track = (id: TrackSummary["track"], label: string, objectives: string[], counts: Partial<TrackSummary> = {}): TrackSummary => ({
  track: id,
  label,
  total: objectives.length,
  completed: 0,
  actionable: 0,
  blocked: 0,
  objectives,
  ...counts,
});

const ROADMAP: RoadmapView = {
  sources: { profileConnected: true, profileConfirmedAt: "2026-12-19T00:00:00.000Z", gameDataAvailable: true, gameDataFetchedAt: "2026-12-19T00:00:00.000Z" },
  preferences: { goals: [], hideSpoilers: true },
  objectives: OBJECTIVES,
  recommended: ["alpha", "beta"],
  tracks: [
    track("story", "Story", []),
    track("mastery", "Mastery", ["beta"], { actionable: 1 }),
    track("economy", "Economy", ["alpha", "gamma", "delta"], { completed: 1, actionable: 1, blocked: 1 }),
    track("endgame", "Endgame", []),
  ],
  verificationTasks: [{ label: "Connect or sync your account so this can be read from your profile", action: "profile", key: null }],
  weights: { impact: 3.5, readiness: 2.5, goal: 2, urgency: 1, ease: 1 },
};

const putBodies = (api: ReturnType<typeof mockApi>, path: string) =>
  api
    .calls()
    .filter((request) => request.method === "PUT" && request.path === path)
    .map((request) => JSON.parse(request.body ?? "{}"));

describe("Roadmap page", () => {
  it("lists recommendations in order and opens their details", async () => {
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
    });
    renderApp("/roadmap");

    const list = await screen.findByRole("list", { name: "Recommended objectives" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("Alpha objective")).toBeTruthy();
    expect(within(items[0]!).getByText("72.5")).toBeTruthy();
    expect(within(items[1]!).getByText("Some requirements unconfirmed")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Details for Alpha objective" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Alpha objective" })).toBeTruthy();
    expect(within(dialog).getByRole("table", { name: /Score breakdown/ })).toBeTruthy();
    expect(within(dialog).getByText("Buy it")).toBeTruthy();
    expect(within(dialog).getByRole("link", { name: /Sample source/ }).getAttribute("rel")).toBe("noopener noreferrer");

    // Follows the unlock link to the blocked objective.
    await userEvent.click(within(dialog).getByRole("button", { name: "Gamma objective" }));
    expect(await within(screen.getByRole("dialog")).findByRole("heading", { name: "Gamma objective" })).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("Needs: Alpha objective.")).toBeTruthy();
  });

  it("opens an objective from the URL and records manual corrections", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
      "PUT /api/progression/manual": (request) => ok({ ...JSON.parse(request.body ?? "{}"), updatedAt: "2026-12-19T00:00:00.000Z" }),
    });
    renderApp("/roadmap?objective=beta");

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Mastery Rank 2")).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Mark Beta objective complete" }));
    await waitFor(() =>
      expect(putBodies(api, "/api/progression/manual")).toEqual([{ kind: "objective", key: "beta", status: "complete" }])
    );

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    await userEvent.click(screen.getByText("Dismissed objectives (1)"));
    await userEvent.click(screen.getByRole("button", { name: "Restore Epsilon objective" }));
    await waitFor(() =>
      expect(putBodies(api, "/api/progression/manual")).toContainEqual({ kind: "objective", key: "epsilon", status: null })
    );
  });

  it("saves goals and the spoiler preference", async () => {
    let view = ROADMAP;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/planner/roadmap": () => ok(view),
      "PUT /api/planner/preferences": (request) => {
        view = { ...view, preferences: { ...view.preferences, ...JSON.parse(request.body ?? "{}") } };
        return ok(view.preferences);
      },
    });
    renderApp("/roadmap");

    await userEvent.click(await screen.findByRole("button", { name: "Mastery", pressed: false }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Mastery/, pressed: true })).toBeTruthy());
    expect(putBodies(api, "/api/planner/preferences")).toEqual([{ goals: ["mastery"] }]);

    await userEvent.click(screen.getByRole("button", { name: "Spoilers hidden" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Spoilers shown" })).toBeTruthy());
    expect(putBodies(api, "/api/planner/preferences")[1]).toEqual({ hideSpoilers: false });
  });

  it("limits goals to three", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/planner/roadmap": () => ok({ ...ROADMAP, preferences: { goals: ["story", "mastery", "economy"], hideSpoilers: true } }),
    });
    renderApp("/roadmap");

    const endgame = await screen.findByRole("button", { name: "Endgame", pressed: false });
    expect((endgame as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Three goals chosen. Remove one to pick another.")).toBeTruthy();
  });

  it("shows the error and retries", async () => {
    let attempts = 0;
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/planner/roadmap": () => (++attempts === 1 ? fail(500, "Planner exploded") : ok(ROADMAP)),
    });
    renderApp("/roadmap");

    expect(await screen.findByText("Planner exploded")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Recommended objectives" })).toBeTruthy();
  });
});

describe("Overview next objective", () => {
  it("shows the top recommendation with a link to its details", async () => {
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
      "GET /api/planner/roadmap": () => ok(ROADMAP),
    });
    renderApp("/");

    expect(await screen.findByText("Alpha objective")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Why and how/ }).getAttribute("href")).toBe("/roadmap?objective=alpha");
  });
});
