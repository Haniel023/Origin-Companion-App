import type {
    ManualObjectiveStatus,
    PlannerPreferences,
    QuestStatus,
    RoadmapView,
    SessionFocus,
    SessionMinutes,
    SessionPlan,
} from "@origin-companion/shared";
import { z } from "zod";

import { OBJECTIVE_CATALOG, type ObjectiveDefinition } from "../engines/planner/catalog.js";
import { buildRoadmap, TRACK_ORDER } from "../engines/planner/planner.js";
import { buildSessionPlan } from "../engines/planner/session.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import type { ManualProgressRepository } from "../repositories/manual-progress.repository.js";
import type { ProgressionService } from "./progression.service.js";

export const PLANNER_PREFERENCES_KEY = "planner.preferences";

export const DEFAULT_PLANNER_PREFERENCES: PlannerPreferences = { goals: [], hideSpoilers: true };

export const trackSchema = z.enum(TRACK_ORDER as [PlannerPreferences["goals"][number], ...PlannerPreferences["goals"]]);

export const plannerPreferencesSchema = z.object({
    goals: z
        .array(trackSchema)
        .max(3)
        .refine((goals) => new Set(goals).size === goals.length, "Goals must be different tracks"),
    hideSpoilers: z.boolean(),
});

export interface PlannerServiceDeps {
    progression: Pick<ProgressionService, "getSnapshot">;
    manual: ManualProgressRepository;
    settings: AppSettingRepository;
    /** Replaceable for tests. */
    catalog?: ObjectiveDefinition[];
}

export interface PlannerService {
    getRoadmap(): Promise<RoadmapView>;
    getSession(minutes: SessionMinutes, focus: SessionFocus): Promise<SessionPlan>;
    getPreferences(): Promise<PlannerPreferences>;
    updatePreferences(changes: Partial<PlannerPreferences>): Promise<PlannerPreferences>;
}

export function createPlannerService(deps: PlannerServiceDeps): PlannerService {
    const { progression, manual, settings } = deps;
    const catalog = deps.catalog ?? OBJECTIVE_CATALOG;
    const platinum = new Map(catalog.flatMap((def) => (def.platinum ? [[def.id, def.platinum] as const] : [])));

    async function getPreferences(): Promise<PlannerPreferences> {
        return (await settings.get(PLANNER_PREFERENCES_KEY, plannerPreferencesSchema)) ?? DEFAULT_PLANNER_PREFERENCES;
    }

    async function getRoadmap(): Promise<RoadmapView> {
        const [snapshot, rows, preferences] = await Promise.all([
            progression.getSnapshot(),
            manual.list(["objective"]),
            getPreferences(),
        ]);

        const quests = new Map<string, QuestStatus>();
        for (const quest of snapshot.quests.quests) {
            if (quest.status) quests.set(quest.uniqueName, quest.status);
        }

        return buildRoadmap({
            catalog,
            facts: { profile: snapshot.profile, mastery: snapshot.mastery, starChart: snapshot.starChart, quests },
            manual: new Map(rows.map((row) => [row.key, row.status as ManualObjectiveStatus])),
            preferences,
            sources: snapshot.sources,
        });
    }

    return {
        getPreferences,

        async updatePreferences(changes) {
            const next = plannerPreferencesSchema.parse({ ...(await getPreferences()), ...changes });
            await settings.set(PLANNER_PREFERENCES_KEY, next);
            return next;
        },

        getRoadmap,

        async getSession(minutes, focus) {
            return buildSessionPlan({ roadmap: await getRoadmap(), minutes, focus, platinum });
        },
    };
}
