import type { PlannerPreferences, RoadmapView } from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";

export const getRoadmap = () => apiGet<RoadmapView>("/api/planner/roadmap");
export const updatePlannerPreferences = (changes: Partial<PlannerPreferences>) =>
  apiSend<PlannerPreferences>("PUT", "/api/planner/preferences", changes);
