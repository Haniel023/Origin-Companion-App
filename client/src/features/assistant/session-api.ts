import type { SessionFocus, SessionMinutes, SessionPlan } from "@origin-companion/shared";

import { apiGet } from "@/services/api";

export const getSessionPlan = (minutes: SessionMinutes, focus: SessionFocus) =>
  apiGet<SessionPlan>(`/api/planner/session?${new URLSearchParams({ minutes: String(minutes), focus })}`);
