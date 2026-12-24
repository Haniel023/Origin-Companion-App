import type { SessionFocus, SessionMinutes } from "@origin-companion/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { progressionKeys } from "@/features/progression/use-progression";
import { getSessionPlan } from "./session-api";

export const sessionKeys = {
  // Under the progression key so progress, account and game data changes refresh the plan.
  plan: (minutes: SessionMinutes, focus: SessionFocus) => [...progressionKeys.all, "session", minutes, focus] as const,
};

export const useSessionPlan = (minutes: SessionMinutes, focus: SessionFocus) =>
  useQuery({
    queryKey: sessionKeys.plan(minutes, focus),
    queryFn: () => getSessionPlan(minutes, focus),
    placeholderData: keepPreviousData,
  });
