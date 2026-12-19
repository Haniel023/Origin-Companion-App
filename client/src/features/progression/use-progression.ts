import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { clearManualProgress, getMastery, getQuestLog, getStarChart, setManualProgress } from "./progression-api";

export const progressionKeys = {
  all: ["progression"] as const,
  mastery: ["progression", "mastery"] as const,
  starChart: ["progression", "star-chart"] as const,
  quests: ["progression", "quests"] as const,
};

export const useMastery = () => useQuery({ queryKey: progressionKeys.mastery, queryFn: getMastery });
export const useStarChart = () => useQuery({ queryKey: progressionKeys.starChart, queryFn: getStarChart });
export const useQuestLog = () => useQuery({ queryKey: progressionKeys.quests, queryFn: getQuestLog });

/** Records or clears one manual entry, then refreshes the progression views. */
export function useSetManualProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setManualProgress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressionKeys.all }),
  });
}

export function useClearManualProgress() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearManualProgress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressionKeys.all }),
  });
}
