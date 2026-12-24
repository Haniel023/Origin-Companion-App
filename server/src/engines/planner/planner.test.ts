import type { MasteryView, NormalizedProfile, PlannerPreferences, ProgressionSources, QuestStatus, StarChartView } from "@origin-companion/shared";
import { describe, expect, it } from "vitest";

import { rawProfileSchema } from "../../integrations/warframe-profile/profile-document.js";
import { buildSampleProfile } from "../../test/fixtures/profile.js";
import { normalizeProfile } from "../profile/normalize-profile.js";
import { OBJECTIVE_CATALOG, type ObjectiveDefinition } from "./catalog.js";
import { evaluateCondition, type PlannerFacts } from "./conditions.js";
import {
    buildRoadmap,
    easeFromEffort,
    findCycles,
    generatedObjectives,
    goalRelevance,
    isGeneratedObjectiveId,
    readinessFrom,
} from "./planner.js";

const SOURCES: ProgressionSources = {
    profileConnected: true,
    profileConfirmedAt: "2026-12-19T00:00:00.000Z",
    gameDataAvailable: true,
    gameDataFetchedAt: "2026-12-19T00:00:00.000Z",
};
const PREFS: PlannerPreferences = { goals: [], hideSpoilers: true };

const profile = (masteryRank = 12): NormalizedProfile =>
    normalizeProfile(rawProfileSchema.parse(buildSampleProfile({ masteryRank })));

const facts = (overrides: Partial<PlannerFacts> = {}): PlannerFacts => ({
    profile: profile(),
    mastery: null,
    starChart: null,
    quests: new Map(),
    ...overrides,
});

const def = (overrides: Partial<ObjectiveDefinition> & Pick<ObjectiveDefinition, "id">): ObjectiveDefinition => ({
    tracks: ["story"],
    title: overrides.id,
    why: "Because.",
    how: [],
    prerequisites: [],
    completion: { type: "manual", label: "Done" },
    effort: { minHours: 1, maxHours: 1 },
    impact: 5,
    sources: [],
    spoilerLevel: 0,
    ...overrides,
});

const roadmap = (catalog: ObjectiveDefinition[], options: { facts?: PlannerFacts; manual?: Map<string, "complete" | "dismissed">; preferences?: PlannerPreferences } = {}) =>
    buildRoadmap({
        catalog,
        facts: options.facts ?? facts(),
        manual: options.manual ?? new Map(),
        preferences: options.preferences ?? PREFS,
        sources: SOURCES,
    });

const find = (view: ReturnType<typeof roadmap>, id: string) => view.objectives.find((entry) => entry.id === id)!;

describe("catalog", () => {
    it("has unique ids, valid references and no requirement loops", () => {
        const ids = OBJECTIVE_CATALOG.map((entry) => entry.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(findCycles(OBJECTIVE_CATALOG)).toEqual([]);

        const references = OBJECTIVE_CATALOG.flatMap((entry) =>
            entry.prerequisites.flatMap(function refs(condition): string[] {
                if (condition.type === "objective") return [condition.id];
                if (condition.type === "any") return condition.conditions.flatMap(refs);
                return [];
            })
        );
        for (const reference of references) expect(ids).toContain(reference);

        for (const entry of OBJECTIVE_CATALOG) {
            expect(entry.impact).toBeGreaterThanOrEqual(0);
            expect(entry.impact).toBeLessThanOrEqual(10);
            expect(entry.effort.minHours).toBeLessThanOrEqual(entry.effort.maxHours);
            expect(entry.sources.length).toBeGreaterThan(0);
            expect(isGeneratedObjectiveId(entry.id)).toBe(false);
        }
    });

    it("includes the Galvanized Chamber example with farm and trade routes", () => {
        const galvanized = OBJECTIVE_CATALOG.find((entry) => entry.id === "galvanized-chamber")!;
        expect(galvanized.alternatives?.map((entry) => entry.kind)).toEqual(["farm", "trade"]);
    });
});

describe("scoring inputs", () => {
    it("maps effort to ease, goals to relevance and requirements to readiness", () => {
        expect(easeFromEffort({ minHours: 0.25, maxHours: 0.5 })).toBe(10);
        expect(easeFromEffort({ minHours: 1, maxHours: 2 })).toBe(8);
        expect(easeFromEffort({ minHours: 20, maxHours: 60 })).toBe(2);
        expect(easeFromEffort({ minHours: 50, maxHours: 100 })).toBe(1);

        expect(goalRelevance(["story"], [])).toBe(5);
        expect(goalRelevance(["story"], ["story", "combat"])).toBe(10);
        expect(goalRelevance(["combat"], ["story", "combat"])).toBe(7);
        expect(goalRelevance(["economy"], ["story"])).toBe(2);

        const met = { label: "a", state: "met" as const, evidence: "confirmed" as const, detail: null, objectiveId: null };
        const unknown = { ...met, state: "unknown" as const };
        expect(readinessFrom([])).toBe(10);
        expect(readinessFrom([met, met])).toBe(10);
        expect(readinessFrom([met, unknown])).toBe(7.5);
    });
});

describe("objective states", () => {
    it("blocks objectives with unmet requirements and names what is missing", () => {
        const view = roadmap([def({ id: "helminth", prerequisites: [{ type: "mastery-rank", min: 20 }] })]);
        const helminth = find(view, "helminth");

        expect(helminth.status).toBe("blocked");
        expect(helminth.score).toBeNull();
        expect(helminth.prerequisites[0]).toMatchObject({ state: "unmet", evidence: "confirmed", detail: "MR 12 recorded" });
        expect(helminth.explanation).toContain("Needs: Mastery Rank 20.");
        expect(view.recommended).toEqual([]);
    });

    it("keeps objectives with unknown requirements actionable but less ready, with verification tasks", () => {
        const view = roadmap([
            def({ id: "second", prerequisites: [{ type: "quest", quest: "/Q/Natah", name: "Natah" }, { type: "mastery-rank", min: 5 }] }),
        ]);
        const second = find(view, "second");

        expect(second.status).toBe("actionable");
        expect(second.drivers.find((driver) => driver.factor === "readiness")?.value).toBe(7.5);
        expect(second.verification).toEqual(['Mark "Natah" in your quest log']);
        expect(view.verificationTasks).toEqual([{ label: 'Mark "Natah" in your quest log', action: "quest", key: "/Q/Natah" }]);
    });

    it("suppresses completed objectives from recommendations", () => {
        const view = roadmap([def({ id: "trade", completion: { type: "mastery-rank", min: 2 } }), def({ id: "other" })]);

        expect(find(view, "trade")).toMatchObject({ status: "completed", score: null });
        expect(view.recommended).toEqual(["other"]);
    });

    it("lets manual entries complete or dismiss objectives and unblock dependants", () => {
        const catalog = [def({ id: "a" }), def({ id: "b", prerequisites: [{ type: "objective", id: "a" }] }), def({ id: "c" })];

        const before = roadmap(catalog);
        expect(find(before, "b").prerequisites[0]).toMatchObject({ state: "unknown", objectiveId: "a" });

        const after = roadmap(catalog, { manual: new Map([["a", "complete"], ["c", "dismissed"]]) });
        expect(find(after, "a")).toMatchObject({ status: "completed", manual: "complete" });
        expect(find(after, "b").prerequisites[0]).toMatchObject({ state: "met" });
        expect(find(after, "c").status).toBe("dismissed");
        expect(after.recommended).toEqual(["b"]);
        expect(find(after, "a").unlocks).toEqual(["b"]);
    });

    it("blocks objectives whose requirement is another objective that is not done", () => {
        const catalog = [
            def({ id: "rank", completion: { type: "mastery-rank", min: 30 } }),
            def({ id: "after", prerequisites: [{ type: "objective", id: "rank" }] }),
        ];
        expect(find(roadmap(catalog), "after")).toMatchObject({ status: "blocked" });
    });

    it("detects requirement loops and refuses to schedule them", () => {
        const catalog = [
            def({ id: "x", prerequisites: [{ type: "objective", id: "y" }] }),
            def({ id: "y", prerequisites: [{ type: "objective", id: "x" }] }),
            def({ id: "z" }),
        ];

        expect(findCycles(catalog)).toEqual([["x", "y"]]);
        const view = roadmap(catalog);
        expect(find(view, "x").status).toBe("blocked");
        expect(find(view, "x").explanation[0]).toMatch(/loop/);
        expect(view.recommended).toEqual(["z"]);
    });
});

describe("ranking", () => {
    it("scores with the proposed weights and explains the drivers", () => {
        const view = roadmap([def({ id: "a", impact: 8, effort: { minHours: 1, maxHours: 2 } })]);
        const a = find(view, "a");

        // impact 8×3.5 + readiness 10×2.5 + goal 5×2 + urgency 0 + ease 8 = 71
        expect(a.score).toBe(71);
        expect(a.drivers.map((driver) => [driver.factor, driver.points])).toEqual([
            ["impact", 28],
            ["readiness", 25],
            ["goal", 10],
            ["urgency", 0],
            ["ease", 8],
        ]);
        expect(a.explanation).toEqual([
            "Impact 8/10.",
            "Every requirement is met.",
            "Estimated 1 h–2 h.",
            "There is no evidence either way; mark it complete if you have done it.",
        ]);
    });

    it("breaks ties by impact, then id, and favours the player's goals", () => {
        const catalog = [
            def({ id: "b-story", tracks: ["story"] }),
            def({ id: "a-story", tracks: ["story"] }),
            def({ id: "combat", tracks: ["combat"] }),
        ];

        expect(roadmap(catalog).recommended).toEqual(["a-story", "b-story", "combat"]);
        const focused = roadmap(catalog, { preferences: { goals: ["combat"], hideSpoilers: true } });
        expect(focused.recommended[0]).toBe("combat");
        expect(find(focused, "combat").explanation).toContain("Matches your goal: Combat power.");
    });
});

describe("spoilers", () => {
    const catalog = [
        def({ id: "secret", spoilerLevel: 2, title: "Reveal", why: "Plot", how: ["Step"], tracks: ["operator"] }),
        def({ id: "after", prerequisites: [{ type: "objective", id: "secret" }] }),
    ];

    it("hides story text and spoiler track names unless allowed", () => {
        const hidden = roadmap(catalog);
        expect(find(hidden, "secret")).toMatchObject({ masked: true, title: "Story objective (hidden)", how: [], sources: [] });
        expect(find(hidden, "secret").completion.label).toBe("Completion condition hidden");
        expect(find(hidden, "after").prerequisites[0]!.label).toBe("Story objective (hidden)");
        expect(hidden.tracks.find((track) => track.track === "operator")?.label).toBe("Story systems");

        const shown = roadmap(catalog, { preferences: { goals: [], hideSpoilers: false } });
        expect(find(shown, "secret")).toMatchObject({ masked: false, title: "Reveal", how: ["Step"] });
        expect(shown.tracks.find((track) => track.track === "operator")?.label).toBe("Operator & Drifter");
    });

    it("does not hide objectives that are already done", () => {
        const view = roadmap(catalog, { manual: new Map([["secret", "complete"]]) });
        expect(find(view, "secret").masked).toBe(false);
    });
});

describe("tracks", () => {
    it("orders each track with requirements first and counts states", () => {
        const catalog = [
            def({ id: "late", impact: 9, prerequisites: [{ type: "objective", id: "early" }] }),
            def({ id: "early", impact: 1 }),
            def({ id: "done", completion: { type: "mastery-rank", min: 1 } }),
        ];
        const story = roadmap(catalog).tracks.find((track) => track.track === "story")!;

        expect(story.objectives).toEqual(["done", "early", "late"]);
        expect(story).toMatchObject({ total: 3, completed: 1, actionable: 2, blocked: 0 });
    });
});

describe("conditions", () => {
    const lookup = () => null;

    it("reads quests, syndicates, intrinsics, junctions and Steel Path records", () => {
        const quests = new Map<string, QuestStatus>([["/Q/A", "complete"], ["/Q/B", "in-progress"]]);
        const f = facts({ quests });

        expect(evaluateCondition({ type: "quest", quest: "/Q/A", name: "A" }, f, lookup).state).toBe("met");
        expect(evaluateCondition({ type: "quest", quest: "/Q/B", name: "B" }, f, lookup)).toMatchObject({ state: "unmet", evidence: "manual" });
        expect(evaluateCondition({ type: "syndicate-rank", tags: ["CetusSyndicate"], min: 2, label: "Ostrons 2" }, f, lookup).state).toBe("met");
        expect(evaluateCondition({ type: "syndicate-rank", tags: ["EntratiSyndicate"], min: 5, label: "Entrati 5" }, f, lookup)).toMatchObject({
            state: "unmet",
            evidence: "inferred",
        });
        expect(evaluateCondition({ type: "intrinsics", tree: "railjack", min: 8, label: "RJ" }, f, lookup)).toMatchObject({ state: "met", detail: "8 of 8 ranks" });
        expect(evaluateCondition({ type: "junctions", min: 13 }, f, lookup)).toMatchObject({ state: "unmet", detail: "1 recorded" });
        expect(evaluateCondition({ type: "steel-path-records" }, f, lookup)).toMatchObject({ state: "met", evidence: "inferred" });
    });

    it("treats missing data as unknown, never as done or not done", () => {
        const empty = facts({ profile: null });
        for (const condition of [
            { type: "mastery-rank" as const, min: 1 },
            { type: "junctions" as const, min: 1 },
            { type: "steel-path-records" as const },
            { type: "items-in-progress-none" as const },
            { type: "regions-complete" as const, regions: ["Earth"], label: "Earth" },
        ]) {
            expect(evaluateCondition(condition, empty, lookup).state).toBe("unknown");
        }
    });

    it("combines alternatives", () => {
        const f = facts({ profile: profile(1) });
        const any = (min: number) => ({
            type: "any" as const,
            label: "Either",
            conditions: [{ type: "manual" as const, label: "M" }, { type: "mastery-rank" as const, min }],
        });
        expect(evaluateCondition(any(1), f, lookup).state).toBe("met");
        expect(evaluateCondition(any(2), f, lookup).state).toBe("unknown");
        expect(
            evaluateCondition({ type: "any", label: "Both unmet", conditions: [{ type: "mastery-rank", min: 5 }, { type: "mastery-rank", min: 6 }] }, f, lookup)
                .state
        ).toBe("unmet");
    });
});

describe("generated objectives", () => {
    const starChart = {
        sources: SOURCES,
        regions: [
            { name: "Earth", nodes: [], normal: { complete: 2, total: 16 }, steelPath: { complete: 0, total: 16 } },
            { name: "Venus", nodes: [], normal: { complete: 0, total: 16 }, steelPath: { complete: 0, total: 16 } },
            { name: "Mars", nodes: [], normal: { complete: 18, total: 18 }, steelPath: { complete: 0, total: 18 } },
            { name: "Zariman", nodes: [], normal: { complete: 1, total: 5 }, steelPath: { complete: 0, total: 5 } },
        ],
    } as unknown as StarChartView;

    const mastery = {
        sources: SOURCES,
        totals: { items: 3, mastered: 0, inProgress: 2, notRecorded: 1 },
        items: [
            { uniqueName: "/A", name: "Far", status: "in-progress", rank: 3, maxRank: 30 },
            { uniqueName: "/B", name: "Close", status: "in-progress", rank: 28, maxRank: 30 },
        ],
    } as unknown as MasteryView;

    it("suggests finishing started core regions and items in progress", () => {
        const generated = generatedObjectives(facts({ starChart, mastery }));

        expect(generated.map((entry) => entry.id)).toEqual(["region:earth", "items-in-progress"]);
        expect(generated[0]).toMatchObject({ title: "Finish Earth", effort: { minHours: 2, maxHours: 5.5 } });
        expect(generated[1]!.how).toEqual(["Close: rank 28 of 30", "Far: rank 3 of 30"]);
        expect(isGeneratedObjectiveId("region:earth")).toBe(true);
    });

    it("count a region as finished once the whole Star Chart is", () => {
        const starChartObjective = def({ id: "star-chart-complete", completion: { type: "manual", label: "Done" } });
        const options = { facts: facts({ starChart, mastery }) };

        expect(find(roadmap([starChartObjective], options), "region:earth").status).toBe("actionable");
        const done = roadmap([starChartObjective], { ...options, manual: new Map([["star-chart-complete", "complete" as const]]) });
        expect(find(done, "region:earth")).toMatchObject({ status: "completed" });
    });
});

describe("requirement inference", () => {
    const catalog = [
        def({ id: "first" }),
        def({ id: "second", prerequisites: [{ type: "objective", id: "first" }] }),
        // Done from profile evidence (MR 12 in the sample profile).
        def({ id: "third", prerequisites: [{ type: "objective", id: "second" }], completion: { type: "mastery-rank", min: 2 } }),
    ];

    it("marks unknown requirements of finished objectives as done (inferred)", () => {
        const view = roadmap(catalog);

        expect(find(view, "third").status).toBe("completed");
        for (const id of ["second", "first"]) {
            expect(find(view, id)).toMatchObject({ status: "completed", completion: { state: "met", evidence: "inferred" } });
        }
        expect(find(view, "second").completion.detail).toContain('"third" is done');
        expect(find(view, "third").prerequisites[0]).toMatchObject({ state: "met", evidence: "inferred" });
    });

    it("never overrides explicit evidence", () => {
        const QUEST_KEY = "/Lotus/Types/Keys/Sample/SampleQuestKeyChain";
        const withQuest = [
            def({ id: "quest", completion: { type: "quest", quest: QUEST_KEY, name: "Sample" } }),
            def({ id: "after", prerequisites: [{ type: "objective", id: "quest" }], completion: { type: "mastery-rank", min: 2 } }),
        ];

        const view = roadmap(withQuest, { facts: facts({ quests: new Map<string, QuestStatus>([[QUEST_KEY, "not-started"]]) }) });
        expect(find(view, "quest")).toMatchObject({ status: "actionable", completion: { state: "unmet", evidence: "manual" } });
    });
});
