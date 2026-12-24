import type { ManualObjectiveStatus } from "@origin-companion/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { progressionKeys, useSetManualProgress } from "@/features/progression/use-progression";
import { getRoadmap, updatePlannerPreferences } from "./planner-api";

export const plannerKeys = {
  // Under the progression key so every progression, account or game data change refreshes it.
  roadmap: [...progressionKeys.all, "roadmap"] as const,
};

export const useRoadmap = () => useQuery({ queryKey: plannerKeys.roadmap, queryFn: getRoadmap });

export function useUpdatePlannerPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePlannerPreferences,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: plannerKeys.roadmap }),
  });
}

/** Marks an objective complete or dismissed, or clears the mark with null. */
export function useSetObjectiveStatus() {
  const setManual = useSetManualProgress();
  return {
    ...setManual,
    setStatus: (id: string, status: ManualObjectiveStatus | null) => setManual.mutate({ kind: "objective", key: id, status }),
  };
}
