import type {
    ConditionResult,
    IntrinsicTree,
    MasteryView,
    NormalizedProfile,
    QuestStatus,
    StarChartView,
} from "@origin-companion/shared";

/** Requirement or completion check, evaluated against the player's facts. */
export type Condition =
    | { type: "mastery-rank"; min: number }
    | { type: "quest"; quest: string; name: string }
    | { type: "objective"; id: string }
    | { type: "regions-complete"; regions: string[]; label: string }
    | { type: "region-complete"; region: string }
    | { type: "steel-path-records" }
    | { type: "junctions"; min: number }
    | { type: "syndicate-rank"; tags: string[]; min: number; label: string }
    | { type: "intrinsics"; tree: IntrinsicTree; min: number; label: string }
    | { type: "items-in-progress-none" }
    | { type: "item-type-levelled"; itemType: string; label: string }
    | { type: "any"; conditions: Condition[]; label: string }
    /** Only you can confirm it; unknown until the objective is marked complete. */
    | { type: "manual"; label: string };

export interface PlannerFacts {
    profile: NormalizedProfile | null;
    mastery: MasteryView | null;
    starChart: StarChartView | null;
    quests: Map<string, QuestStatus>;
}

/** Resolves another objective's completion state (provided by the planner). */
export type ObjectiveLookup = (id: string) => { title: string; state: "met" | "unmet" | "unknown" } | null;

const result = (
    label: string,
    state: ConditionResult["state"],
    evidence: ConditionResult["evidence"],
    detail: string | null,
    objectiveId: string | null = null
): ConditionResult => ({ label, state, evidence, detail, objectiveId });

/** Region name match that tolerates suffixes in the game data, e.g. "Eris Mortem" for "Eris". */
export function regionMatches(region: string, wanted: string): boolean {
    return region === wanted || region.startsWith(`${wanted} `);
}

export function evaluateCondition(condition: Condition, facts: PlannerFacts, lookup: ObjectiveLookup): ConditionResult {
    const { profile, mastery, starChart } = facts;
    const profileMissions = profile?.missions.available ? profile.missions : null;

    switch (condition.type) {
        case "mastery-rank": {
            const label = `Mastery Rank ${condition.min}`;
            if (profile?.masteryRank === null || profile?.masteryRank === undefined) {
                return result(label, "unknown", "unknown", "No profile Mastery Rank");
            }
            return result(
                label,
                profile.masteryRank >= condition.min ? "met" : "unmet",
                "confirmed",
                `MR ${profile.masteryRank} recorded`
            );
        }

        case "quest": {
            const label = `Quest: ${condition.name}`;
            const status = facts.quests.get(condition.quest);
            if (!status) return result(label, "unknown", "unknown", "Not tracked in your quest log");
            return result(
                label,
                status === "complete" ? "met" : "unmet",
                "manual",
                status === "complete" ? "Marked complete" : status === "in-progress" ? "Marked in progress" : "Marked not started"
            );
        }

        case "objective": {
            const target = lookup(condition.id);
            if (!target) return result(`Objective ${condition.id}`, "unknown", "unknown", "Unknown objective", condition.id);
            const detail = target.state === "met" ? "Done" : target.state === "unmet" ? "Not done yet" : "Not confirmed yet";
            return result(target.title, target.state, target.state === "unknown" ? "unknown" : "inferred", detail, condition.id);
        }

        case "regions-complete":
        case "region-complete": {
            const wanted = condition.type === "region-complete" ? [condition.region] : condition.regions;
            const label = condition.type === "region-complete" ? `All ${condition.region} nodes` : condition.label;
            if (!starChart || starChart.regions.length === 0) {
                return result(label, "unknown", "unknown", "No Star Chart data");
            }
            const regions = starChart.regions.filter((region) => wanted.some((name) => regionMatches(region.name, name)));
            const total = regions.reduce((sum, region) => sum + region.normal.total, 0);
            const complete = regions.reduce((sum, region) => sum + region.normal.complete, 0);
            if (total === 0) return result(label, "unknown", "unknown", "Regions not in the game data");
            if (complete === total) return result(label, "met", "confirmed", `${complete} of ${total} nodes complete`);
            if (!profileMissions && complete === 0) return result(label, "unknown", "unknown", "No mission records");
            return result(label, "unmet", "inferred", `${complete} of ${total} nodes have a completion record`);
        }

        case "steel-path-records": {
            const label = "Steel Path records";
            const found = profileMissions?.entries.some((entry) => entry.tier === 1 && (entry.completes ?? 0) > 0) ?? false;
            return found
                ? result(label, "met", "inferred", "Steel Path mission records found (tier mapping unverified)")
                : result(label, "unknown", "unknown", "No Steel Path records found");
        }

        case "junctions": {
            const label = `${condition.min} junctions`;
            if (!profileMissions) return result(label, "unknown", "unknown", "No mission records");
            const count = profileMissions.junctionsCompleted;
            return result(label, count >= condition.min ? "met" : "unmet", count >= condition.min ? "confirmed" : "inferred", `${count} recorded`);
        }

        case "syndicate-rank": {
            const label = condition.label;
            if (!profile?.syndicates.available) return result(label, "unknown", "unknown", "No syndicate data");
            const ranks = profile.syndicates.entries
                .filter((entry) => condition.tags.includes(entry.tag))
                .map((entry) => entry.rank ?? 0);
            const best = ranks.length > 0 ? Math.max(...ranks) : 0;
            return result(
                label,
                best >= condition.min ? "met" : "unmet",
                ranks.length > 0 ? "confirmed" : "inferred",
                ranks.length > 0 ? `Highest rank ${best}` : "No standing recorded"
            );
        }

        case "intrinsics": {
            const label = condition.label;
            if (!profile?.intrinsics.available) return result(label, "unknown", "unknown", "No intrinsics data");
            const total = profile.intrinsics.entries
                .filter((entry) => entry.tree === condition.tree)
                .reduce((sum, entry) => sum + Math.max(0, entry.rank), 0);
            return result(label, total >= condition.min ? "met" : "unmet", "confirmed", `${total} of ${condition.min} ranks`);
        }

        case "items-in-progress-none": {
            const label = "No items left in progress";
            if (!mastery || !mastery.sources.profileConnected) return result(label, "unknown", "unknown", "No mastery evidence");
            const count = mastery.totals.inProgress;
            return result(label, count === 0 ? "met" : "unmet", "confirmed", `${count} in progress`);
        }

        case "item-type-levelled": {
            const label = condition.label;
            const items = mastery?.items.filter((item) => item.type === condition.itemType) ?? [];
            if (items.some((item) => item.status !== "not-recorded")) {
                return result(label, "met", items.some((item) => item.evidence === "confirmed") ? "confirmed" : "manual", "XP recorded");
            }
            return result(label, "unknown", "unknown", "No XP recorded");
        }

        case "any": {
            const parts = condition.conditions.map((part) => evaluateCondition(part, facts, lookup));
            const met = parts.find((part) => part.state === "met");
            if (met) return result(condition.label, "met", met.evidence, met.label);
            if (parts.every((part) => part.state === "unmet")) {
                return result(condition.label, "unmet", "inferred", parts.map((part) => part.label).join(" or ") + ": not yet");
            }
            return result(condition.label, "unknown", "unknown", parts.map((part) => `${part.label}: ${part.detail ?? part.state}`).join("; "));
        }

        case "manual":
            return result(condition.label, "unknown", "unknown", "Mark the objective complete when you have done it");
    }
}

/** Objective ids a condition depends on (for the dependency graph). */
export function objectiveReferences(condition: Condition): string[] {
    if (condition.type === "objective") return [condition.id];
    if (condition.type === "any") return condition.conditions.flatMap(objectiveReferences);
    return [];
}
