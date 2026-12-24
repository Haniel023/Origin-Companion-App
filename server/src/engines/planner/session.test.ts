import type { PlannedObjective, RoadmapView } from "@origin-companion/shared";
import { describe, expect, it } from "vitest";

import { buildSessionPlan, bufferMinutes, focusMatch, formatMinutes, maxSteps, SESSION_FOCUS, SESSION_MINUTES, workGroup } from "./session.js";

/** Synthetic roadmap objectives; not real recommendations. */
const objective = (overrides: Partial<PlannedObjective> & Pick<PlannedObjective, "id">): PlannedObjective => ({
    tracks: ["economy"],
    title: overrides.id,
    why: "Because.",
    how: ["Do it."],
    status: "actionable",
    completion: { label: "Done", state: "unknown", evidence: "unknown", detail: null, objectiveId: null },
    prerequisites: [],
    verification: [],
    effort: { minHours: 1, maxHours: 2 },
    impact: 5,
    alternatives: [],
    requires: [],
    unlocks: [],
    sources: [],
    spoilerLevel: 0,
    masked: false,
    score: 50,
    drivers: [{ factor: "ease", value: 5, weight: 1, points: 5 }],
    explanation: [],
    manual: null,
    generated: false,
    ...overrides,
});

const roadmap = (objectives: PlannedObjective[], overrides: Partial<RoadmapView> = {}): RoadmapView => ({
    sources: { profileConnected: true, profileConfirmedAt: null, gameDataAvailable: true, gameDataFetchedAt: null },
    preferences: { goals: [], hideSpoilers: true },
    objectives,
    recommended: [],
    tracks: [],
    verificationTasks: [],
    weights: { impact: 3.5, readiness: 2.5, goal: 2, urgency: 1, ease: 1 },
    ...overrides,
});

const NO_PLATINUM = new Map<string, string>();

describe("session plan", () => {
    const objectives = [
        objective({ id: "quick", score: 80, effort: { minHours: 0.5, maxHours: 0.5 } }),
        objective({ id: "long", score: 70, effort: { minHours: 5, maxHours: 20 } }),
        objective({ id: "medium", score: 60, effort: { minHours: 1, maxHours: 1 }, tracks: ["mastery"] }),
        objective({ id: "relics", score: 40, effort: { minHours: 0.5, maxHours: 1 } }),
        objective({ id: "region:earth", score: 75, effort: { minHours: 1, maxHours: 2 }, tracks: ["star-chart", "mastery"], generated: true }),
        objective({ id: "star-chart-complete", score: 74, effort: { minHours: 20, maxHours: 60 }, tracks: ["star-chart", "mastery"] }),
        objective({ id: "done", status: "completed", score: null }),
        objective({ id: "blocked", status: "blocked", score: null }),
        objective({ id: "dismissed", status: "dismissed", score: null, manual: "dismissed" }),
    ];

    it("never exceeds the budget, for every length and focus", () => {
        const platinum = new Map([["relics", "Prime parts can be traded."]]);
        for (const minutes of SESSION_MINUTES) {
            for (const focus of SESSION_FOCUS) {
                const plan = buildSessionPlan({ roadmap: roadmap(objectives), minutes, focus, platinum });
                expect(plan.plannedMinutes + plan.bufferMinutes).toBeLessThanOrEqual(minutes);
                expect(plan.plannedMinutes).toBe(plan.steps.reduce((sum, step) => sum + step.minutes, 0));
                expect(plan.steps.length).toBeLessThanOrEqual(maxSteps(minutes, focus));

                const ids = plan.steps.map((step) => step.objectiveId);
                expect(new Set(ids).size).toBe(ids.length);
                expect(ids).not.toContain("done");
                expect(ids).not.toContain("blocked");
                expect(ids).not.toContain("dismissed");
                for (const step of plan.steps) {
                    expect(step.minutes).toBeGreaterThanOrEqual(15);
                    if (step.kind === "complete") expect(step.minutes).toBeGreaterThanOrEqual(step.estimate.maxMinutes);
                    else expect(step.minutes).toBeLessThan(step.estimate.maxMinutes);
                }
            }
        }
    });

    it("schedules whole objectives that fit and time-boxes longer ones", () => {
        const leftover = buildSessionPlan({
            roadmap: roadmap([objective({ id: "short", score: 90, effort: { minHours: 0.5, maxHours: 0.5 } }), objective({ id: "big", score: 80, effort: { minHours: 3, maxHours: 6 } })]),
            minutes: 180,
            focus: "balanced",
            platinum: NO_PLATINUM,
        });
        // The time-boxed step takes what is left: 180 - 30.
        expect(leftover.steps.map((step) => [step.objectiveId, step.kind, step.minutes])).toEqual([
            ["short", "complete", 30],
            ["big", "progress", 150],
        ]);

        const plan = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 120, focus: "balanced", platinum: NO_PLATINUM });

        expect(plan.steps.map((step) => [step.objectiveId, step.kind, step.minutes])).toEqual([
            ["quick", "complete", 30],
            // 40-minute blocks; the first time-boxed step also gets the 10 minutes left at the end.
            ["region:earth", "progress", 50],
            ["long", "progress", 40],
        ]);
        expect(plan.plannedMinutes).toBe(120);
        expect(plan.steps.find((step) => step.objectiveId === "long")?.kind).toBe("progress");
        expect(plan.steps.find((step) => step.objectiveId === "long")?.reasons).toContain(
            "Takes 5 h–20 h in total, so this session makes progress on it."
        );
    });

    it("schedules overlapping Star Chart work once", () => {
        const plan = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 180, focus: "mastery", platinum: NO_PLATINUM });
        const ids = plan.steps.map((step) => step.objectiveId);

        expect(ids).toContain("region:earth");
        expect(ids).not.toContain("star-chart-complete");
        expect(plan.skipped).toContainEqual({
            objectiveId: "star-chart-complete",
            title: "star-chart-complete",
            reason: 'Covers the same work as "region:earth".',
        });
    });

    it("puts requirements first and leaves what depends on them for later", () => {
        const plan = buildSessionPlan({
            roadmap: roadmap([
                objective({ id: "first", score: 40 }),
                objective({ id: "second", score: 90, requires: ["first"] }),
                objective({ id: "after-done", score: 85, requires: ["finished"] }),
                objective({ id: "finished", status: "completed", score: null }),
            ]),
            minutes: 180,
            focus: "balanced",
            platinum: NO_PLATINUM,
        });

        expect(plan.steps.map((step) => step.objectiveId)).toEqual(["after-done", "first"]);
        expect(plan.skipped).toEqual([{ objectiveId: "second", title: "second", reason: "Needs first first." }]);
    });

    it("favours the chosen focus and says when nothing matches", () => {
        const platinum = new Map([["relics", "Prime parts can be traded."]]);
        const plan = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 60, focus: "platinum", platinum });
        expect(plan.steps[0]).toMatchObject({ objectiveId: "relics" });
        expect(plan.steps[0]!.reasons[0]).toBe("Prime parts can be traded.");
        expect(plan.notes.join(" ")).toMatch(/nothing here promises Platinum per hour/);

        const none = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 60, focus: "platinum", platinum: NO_PLATINUM });
        expect(none.notes.join(" ")).toMatch(/None of your ready objectives lead to Platinum/);

        const story = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 60, focus: "story", platinum: NO_PLATINUM });
        expect(story.notes.join(" ")).toMatch(/None of your ready objectives match the story focus/);
    });

    it("keeps a relaxed session short with free time", () => {
        const plan = buildSessionPlan({ roadmap: roadmap(objectives), minutes: 120, focus: "relaxed", platinum: NO_PLATINUM });

        expect(plan.bufferMinutes).toBe(30);
        expect(plan.steps.length).toBeLessThanOrEqual(2);
        expect(plan.plannedMinutes).toBeLessThanOrEqual(90);
        expect(plan.notes).toContain("30 min is left free for a relaxed pace.");
    });

    it("leaves hidden story objectives out and says so", () => {
        const plan = buildSessionPlan({
            roadmap: roadmap([objective({ id: "secret", score: 99, masked: true, title: "Story objective (hidden)" }), objective({ id: "open" })]),
            minutes: 60,
            focus: "story",
            platinum: NO_PLATINUM,
        });

        expect(plan.steps.map((step) => step.objectiveId)).toEqual(["open"]);
        expect(plan.notes).toContain("1 hidden story objective was left out. Turn off spoiler protection on the Roadmap to include them.");
    });

    it("explains an empty plan", () => {
        const plan = buildSessionPlan({
            roadmap: roadmap([objective({ id: "done", status: "completed", score: null })], {
                sources: { profileConnected: false, profileConfirmedAt: null, gameDataAvailable: false, gameDataFetchedAt: null },
            }),
            minutes: 30,
            focus: "balanced",
            platinum: NO_PLATINUM,
        });

        expect(plan.steps).toEqual([]);
        expect(plan.plannedMinutes).toBe(0);
        expect(plan.notes).toContain("No account is connected, so your progress is treated as unknown.");
        expect(plan.notes.at(-1)).toMatch(/^Nothing fits right now/);
    });
});

describe("session helpers", () => {
    it("format, group and size sessions", () => {
        expect(formatMinutes(45)).toBe("45 min");
        expect(formatMinutes(120)).toBe("2 h");
        expect(formatMinutes(90)).toBe("1 h 30 min");
        expect(workGroup("region:earth")).toBe(workGroup("star-chart-complete"));
        expect(workGroup("void-relics")).toBe("void-relics");
        expect(bufferMinutes(60, "relaxed")).toBe(15);
        expect(bufferMinutes(60, "balanced")).toBe(0);
        expect(maxSteps(30, "balanced")).toBe(2);
        expect(maxSteps(180, "balanced")).toBe(4);
        expect(focusMatch(objective({ id: "x", tracks: ["combat"] }), "power", NO_PLATINUM)).toBe("Fits the power focus.");
        expect(focusMatch(objective({ id: "x", tracks: ["combat"] }), "balanced", NO_PLATINUM)).toBeNull();
    });
});
