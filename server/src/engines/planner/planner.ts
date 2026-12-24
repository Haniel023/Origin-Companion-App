import type {
    ConditionResult,
    EffortRange,
    ManualObjectiveStatus,
    ObjectiveTrack,
    PlannedObjective,
    PlannerPreferences,
    ProgressionSources,
    RoadmapView,
    ScoreDriver,
    ScoreFactor,
    TrackSummary,
    VerificationTask,
} from "@origin-companion/shared";

import { CORE_REGIONS, type ObjectiveDefinition } from "./catalog.js";
import { evaluateCondition, objectiveReferences, regionMatches, type Condition, type PlannerFacts } from "./conditions.js";

/** Proposed weights from the project specification; tunable, not validated. Inputs are 0–10, so scores are 0–100. */
export const SCORE_WEIGHTS: Record<ScoreFactor, number> = { impact: 3.5, readiness: 2.5, goal: 2, urgency: 1, ease: 1 };
export const RECOMMENDED_COUNT = 5;

export const TRACK_ORDER: ObjectiveTrack[] = [
    "story",
    "star-chart",
    "combat",
    "mastery",
    "factions",
    "operator",
    "special-systems",
    "economy",
    "endgame",
];

export function trackLabel(track: ObjectiveTrack, hideSpoilers: boolean): string {
    switch (track) {
        case "story":
            return "Story";
        case "star-chart":
            return "Star Chart";
        case "combat":
            return "Combat power";
        case "mastery":
            return "Mastery";
        case "factions":
            return "Factions";
        case "operator":
            return hideSpoilers ? "Story systems" : "Operator & Drifter";
        case "special-systems":
            return "Special systems";
        case "economy":
            return "Economy";
        case "endgame":
            return "Endgame";
    }
}

const GENERATED_PREFIXES = ["region:", "items-in-progress"];

export function isGeneratedObjectiveId(id: string): boolean {
    return GENERATED_PREFIXES.some((prefix) => id.startsWith(prefix));
}

export interface GeneratedObjective extends ObjectiveDefinition {
    generated: true;
}

const roundHalf = (value: number) => Math.max(0.5, Math.round(value * 2) / 2);

/** Objectives built from the player's own data: partly finished regions and items in progress. */
export function generatedObjectives(facts: PlannerFacts): GeneratedObjective[] {
    const result: GeneratedObjective[] = [];

    for (const region of facts.starChart?.regions ?? []) {
        if (!CORE_REGIONS.some((name) => regionMatches(region.name, name))) continue;
        const { complete, total } = region.normal;
        const remaining = total - complete;
        if (complete === 0 || remaining === 0) continue;

        result.push({
            id: `region:${region.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            tracks: ["star-chart", "mastery"],
            title: `Finish ${region.name}`,
            why: `${remaining} of ${total} nodes have no completion record. Each first node completion gives mastery.`,
            how: ["Open the region on the Star Chart page to see which nodes are left."],
            prerequisites: [],
            // A finished Star Chart covers every region, even when a node record is missing.
            completion: {
                type: "any",
                label: `All ${region.name} nodes`,
                conditions: [
                    { type: "region-complete", region: region.name },
                    { type: "objective", id: "star-chart-complete" },
                ],
            },
            effort: { minHours: roundHalf(remaining * 0.15), maxHours: roundHalf(remaining * 0.4) },
            impact: 5,
            sources: [{ label: "Your Star Chart records", url: null }],
            spoilerLevel: 0,
            generated: true,
        });
    }

    const mastery = facts.mastery;
    if (mastery?.sources.profileConnected && mastery.totals.inProgress > 0) {
        const count = mastery.totals.inProgress;
        const closest = mastery.items
            .filter((item) => item.status === "in-progress")
            // Closest to max rank first.
            .sort((a, b) => a.maxRank - (a.rank ?? 0) - (b.maxRank - (b.rank ?? 0)) || a.name.localeCompare(b.name))
            .slice(0, 5);

        result.push({
            id: "items-in-progress",
            tracks: ["mastery"],
            title: `Finish levelling ${count} ${count === 1 ? "item" : "items"} in progress`,
            why: "Items you have part-levelled give the rest of their mastery when they reach max rank.",
            how: closest.map((item) => `${item.name}: rank ${item.rank ?? 0} of ${item.maxRank}`),
            prerequisites: [],
            completion: { type: "items-in-progress-none" },
            effort: { minHours: roundHalf(Math.min(count * 0.3, 40)), maxHours: roundHalf(Math.min(count, 60)) },
            impact: 6,
            sources: [{ label: "Your mastery evidence", url: null }],
            spoilerLevel: 0,
            generated: true,
        });
    }

    return result;
}

/** Every cycle in the requirement graph, each as a list of objective ids. */
export function findCycles(definitions: Array<Pick<ObjectiveDefinition, "id" | "prerequisites">>): string[][] {
    const edges = new Map(definitions.map((def) => [def.id, def.prerequisites.flatMap(objectiveReferences)]));
    const state = new Map<string, "visiting" | "done">();
    const stack: string[] = [];
    const cycles: string[][] = [];

    const visit = (id: string) => {
        if (state.get(id) === "done") return;
        if (state.get(id) === "visiting") {
            cycles.push(stack.slice(stack.indexOf(id)));
            return;
        }
        state.set(id, "visiting");
        stack.push(id);
        for (const next of edges.get(id) ?? []) {
            if (edges.has(next)) visit(next);
        }
        stack.pop();
        state.set(id, "done");
    };

    for (const id of [...edges.keys()].sort()) visit(id);
    return cycles;
}

/** Ease 0–10 from the midpoint of the effort range (shorter is easier). */
export function easeFromEffort({ minHours, maxHours }: EffortRange): number {
    const hours = (minHours + maxHours) / 2;
    if (hours <= 0.5) return 10;
    if (hours <= 1) return 9;
    if (hours <= 2) return 8;
    if (hours <= 4) return 7;
    if (hours <= 8) return 5;
    if (hours <= 16) return 4;
    if (hours <= 40) return 2;
    return 1;
}

export function goalRelevance(tracks: ObjectiveTrack[], goals: ObjectiveTrack[]): number {
    if (goals.length === 0) return 5;
    if (goals[0] !== undefined && tracks.includes(goals[0])) return 10;
    if (goals.some((goal) => tracks.includes(goal))) return 7;
    return 2;
}

export function readinessFrom(prerequisites: ConditionResult[]): number {
    if (prerequisites.length === 0) return 10;
    const met = prerequisites.filter((entry) => entry.state === "met").length;
    const unknown = prerequisites.filter((entry) => entry.state === "unknown").length;
    return Math.round(((met + unknown * 0.5) / prerequisites.length) * 100) / 10;
}

function formatHours({ minHours, maxHours }: EffortRange): string {
    const fmt = (hours: number) => (hours < 1 ? `${Math.round(hours * 60)} min` : `${hours} h`);
    return minHours === maxHours ? fmt(minHours) : `${fmt(minHours)}–${fmt(maxHours)}`;
}

function verificationFor(condition: Condition, result: ConditionResult): VerificationTask | null {
    if (result.state !== "unknown") return null;
    switch (condition.type) {
        case "quest":
            return { label: `Mark "${condition.name}" in your quest log`, action: "quest", key: condition.quest };
        case "objective":
            return { label: `Confirm "${result.label}"`, action: "objective", key: condition.id };
        case "mastery-rank":
        case "syndicate-rank":
        case "intrinsics":
        case "junctions":
        case "steel-path-records":
            return { label: "Connect or sync your account so this can be read from your profile", action: "profile", key: null };
        case "any":
            return { label: `Confirm: ${condition.label}`, action: "objective", key: null };
        default:
            return null;
    }
}

const MASKED_TITLE = "Story objective (hidden)";
const MASKED_COMPLETION = "Completion condition hidden";
const MASKED_WHY = "Hidden to avoid story spoilers. Turn off spoiler protection on the Roadmap to read it.";

export interface RoadmapInput {
    catalog: ObjectiveDefinition[];
    facts: PlannerFacts;
    manual: Map<string, ManualObjectiveStatus>;
    preferences: PlannerPreferences;
    sources: ProgressionSources;
}

export function buildRoadmap({ catalog, facts, manual, preferences, sources }: RoadmapInput): RoadmapView {
    const definitions: Array<ObjectiveDefinition & { generated?: boolean }> = [...catalog, ...generatedObjectives(facts)];
    const byId = new Map(definitions.map((def) => [def.id, def]));
    const inCycle = new Set(findCycles(definitions).flat());
    const isMasked = (def: ObjectiveDefinition, completed: boolean) =>
        preferences.hideSpoilers && def.spoilerLevel >= 2 && !completed;

    // Completion states, memoized; a reference loop resolves to unknown instead of recursing forever.
    const completion = new Map<string, ConditionResult>();
    const inferred = new Map<string, ConditionResult>();
    const resolving = new Set<string>();

    const lookup = (id: string) => {
        const def = byId.get(id);
        if (!def) return null;
        const state = completionOf(def).state;
        return { title: isMasked(def, state === "met") ? MASKED_TITLE : def.title, state };
    };

    function completionOf(def: ObjectiveDefinition): ConditionResult {
        const cached = completion.get(def.id);
        if (cached) return cached;
        if (manual.get(def.id) === "complete") {
            const marked: ConditionResult = {
                label: "Marked complete",
                state: "met",
                evidence: "manual",
                detail: "Marked complete by you",
                objectiveId: null,
            };
            completion.set(def.id, marked);
            return marked;
        }
        const implied = inferred.get(def.id);
        if (implied) {
            completion.set(def.id, implied);
            return implied;
        }
        if (resolving.has(def.id)) {
            return { label: def.title, state: "unknown", evidence: "unknown", detail: "Circular reference", objectiveId: null };
        }
        resolving.add(def.id);
        const evaluated = evaluateCondition(def.completion, facts, lookup);
        resolving.delete(def.id);
        completion.set(def.id, evaluated);
        return evaluated;
    }

    // Something that is done implies its direct requirements were met. Only unknown requirements are
    // inferred: an explicit "not started" in the quest log, or unmet profile evidence, is never overridden.
    for (let changed = true; changed; ) {
        changed = false;
        for (const def of definitions) {
            if (completionOf(def).state !== "met") continue;
            for (const condition of def.prerequisites) {
                if (condition.type !== "objective" || inferred.has(condition.id)) continue;
                const target = byId.get(condition.id);
                if (!target || completionOf(target).state !== "unknown") continue;
                inferred.set(target.id, {
                    label: "Done (implied)",
                    state: "met",
                    evidence: "inferred",
                    detail: `Implied because "${def.title}" is done and requires it.`,
                    objectiveId: null,
                });
                changed = true;
            }
        }
        if (changed) completion.clear();
    }

    const unlocks = new Map<string, string[]>();
    for (const def of definitions) {
        for (const required of def.prerequisites.flatMap(objectiveReferences)) {
            unlocks.set(required, [...(unlocks.get(required) ?? []), def.id]);
        }
    }

    const tasks = new Map<string, VerificationTask>();

    const objectives: PlannedObjective[] = definitions.map((def) => {
        const done = completionOf(def);
        const prerequisites = def.prerequisites.map((condition) => evaluateCondition(condition, facts, lookup));
        const verification = def.prerequisites
            .map((condition, index) => verificationFor(condition, prerequisites[index]!))
            .filter((task): task is VerificationTask => task !== null);
        const override = manual.get(def.id) ?? null;
        const unmet = prerequisites.filter((entry) => entry.state === "unmet");

        let status: PlannedObjective["status"];
        if (override === "dismissed") status = "dismissed";
        else if (done.state === "met") status = "completed";
        else if (inCycle.has(def.id) || unmet.length > 0) status = "blocked";
        else status = "actionable";

        const masked = isMasked(def, status === "completed");
        let drivers: ScoreDriver[] = [];
        let score: number | null = null;
        const explanation: string[] = [];

        if (status === "actionable") {
            const values: Record<ScoreFactor, number> = {
                impact: def.impact,
                readiness: readinessFrom(prerequisites),
                goal: goalRelevance(def.tracks, preferences.goals),
                urgency: def.urgency ?? 0,
                ease: easeFromEffort(def.effort),
            };
            drivers = (Object.keys(SCORE_WEIGHTS) as ScoreFactor[]).map((factor) => ({
                factor,
                value: values[factor],
                weight: SCORE_WEIGHTS[factor],
                points: Math.round(values[factor] * SCORE_WEIGHTS[factor] * 10) / 10,
            }));
            score = Math.round(drivers.reduce((sum, driver) => sum + driver.points, 0) * 10) / 10;

            explanation.push(`Impact ${values.impact}/10.`);
            explanation.push(
                values.readiness === 10
                    ? "Every requirement is met."
                    : `Some requirements are not confirmed yet (readiness ${values.readiness}/10).`
            );
            if (preferences.goals.length > 0 && values.goal >= 7) {
                const goal = preferences.goals.find((entry) => def.tracks.includes(entry));
                if (goal) explanation.push(`Matches your goal: ${trackLabel(goal, preferences.hideSpoilers)}.`);
            }
            explanation.push(`Estimated ${formatHours(def.effort)}.`);
            if (done.state === "unknown") explanation.push("There is no evidence either way; mark it complete if you have done it.");
            for (const task of verification) tasks.set(`${task.action}:${task.key ?? task.label}`, task);
        } else if (status === "blocked") {
            if (inCycle.has(def.id)) explanation.push("Its requirements form a loop, so it cannot be scheduled.");
            if (unmet.length > 0) explanation.push(`Needs: ${unmet.map((entry) => entry.label).join(", ")}.`);
            for (const task of verification) tasks.set(`${task.action}:${task.key ?? task.label}`, task);
        } else if (status === "completed") {
            explanation.push(done.detail ?? "Done.");
        } else {
            explanation.push("You dismissed this objective.");
        }

        return {
            id: def.id,
            tracks: def.tracks,
            title: masked ? MASKED_TITLE : def.title,
            why: masked ? MASKED_WHY : def.why,
            how: masked ? [] : def.how,
            status,
            completion: masked ? { ...done, label: MASKED_COMPLETION } : done,
            prerequisites,
            verification: verification.map((task) => task.label),
            effort: def.effort,
            impact: def.impact,
            alternatives: masked ? [] : (def.alternatives ?? []),
            requires: def.prerequisites.flatMap(objectiveReferences),
            unlocks: unlocks.get(def.id) ?? [],
            // Wiki page titles name the content, so they are hidden with the text.
            sources: masked ? [] : def.sources,
            spoilerLevel: def.spoilerLevel,
            masked,
            score,
            drivers,
            explanation,
            manual: override,
            generated: def.generated === true,
        };
    });

    const statusOrder: Record<PlannedObjective["status"], number> = { actionable: 0, blocked: 1, completed: 2, dismissed: 3 };
    objectives.sort(
        (a, b) =>
            statusOrder[a.status] - statusOrder[b.status] ||
            (b.score ?? 0) - (a.score ?? 0) ||
            b.impact - a.impact ||
            a.id.localeCompare(b.id)
    );

    return {
        sources,
        preferences,
        objectives,
        recommended: objectives
            .filter((entry) => entry.status === "actionable")
            .slice(0, RECOMMENDED_COUNT)
            .map((entry) => entry.id),
        tracks: buildTracks(objectives, preferences.hideSpoilers),
        verificationTasks: [...tasks.values()].sort((a, b) => a.label.localeCompare(b.label)),
        weights: SCORE_WEIGHTS,
    };
}

/** Per-track lists in dependency order (requirements first), then impact and id. */
function buildTracks(objectives: PlannedObjective[], hideSpoilers: boolean): TrackSummary[] {
    return TRACK_ORDER.map((track) => {
        const members = objectives.filter((entry) => entry.tracks.includes(track) && entry.status !== "dismissed");
        const ids = new Set(members.map((entry) => entry.id));
        const remaining = new Map(members.map((entry) => [entry.id, entry.requires.filter((id) => ids.has(id))]));
        const ordered: string[] = [];
        const byPriority = (a: PlannedObjective, b: PlannedObjective) => b.impact - a.impact || a.id.localeCompare(b.id);

        while (remaining.size > 0) {
            const ready = members
                .filter((entry) => remaining.has(entry.id) && remaining.get(entry.id)!.every((id) => !remaining.has(id)))
                .sort(byPriority);
            // A loop inside the track: take the rest in priority order.
            const next = ready.length > 0 ? ready : members.filter((entry) => remaining.has(entry.id)).sort(byPriority);
            for (const entry of next) {
                ordered.push(entry.id);
                remaining.delete(entry.id);
            }
        }

        return {
            track,
            label: trackLabel(track, hideSpoilers),
            total: members.length,
            completed: members.filter((entry) => entry.status === "completed").length,
            actionable: members.filter((entry) => entry.status === "actionable").length,
            blocked: members.filter((entry) => entry.status === "blocked").length,
            objectives: ordered,
        };
    });
}
