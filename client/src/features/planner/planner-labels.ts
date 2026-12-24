import type { ConditionState, EffortRange, ObjectiveStatus, ScoreFactor } from "@origin-companion/shared";

type BadgeStatus = "success" | "warning" | "danger" | "info" | "neutral";

export const OBJECTIVE_STATUS: Record<ObjectiveStatus, { label: string; badge: BadgeStatus }> = {
  actionable: { label: "Ready", badge: "info" },
  blocked: { label: "Blocked", badge: "warning" },
  completed: { label: "Done", badge: "success" },
  dismissed: { label: "Dismissed", badge: "neutral" },
};

export const CONDITION_STATE: Record<ConditionState, { label: string; className: string }> = {
  met: { label: "Met", className: "text-success" },
  unmet: { label: "Not met", className: "text-destructive" },
  unknown: { label: "Unknown", className: "text-muted-foreground" },
};

export const FACTOR_LABEL: Record<ScoreFactor, string> = {
  impact: "Impact",
  readiness: "Readiness",
  goal: "Goal relevance",
  urgency: "Urgency",
  ease: "Ease",
};

function hours(value: number): string {
  if (value < 1) return `${Math.round(value * 60)} min`;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} h`;
}

/** "30 min–1 h", "2–8 h" or "3 h": estimates, always shown as ranges. */
export function formatEffort({ minHours, maxHours }: EffortRange): string {
  if (minHours === maxHours) return hours(minHours);
  if (minHours >= 1) return `${hours(minHours).replace(" h", "")}–${hours(maxHours)}`;
  return `${hours(minHours)}–${hours(maxHours)}`;
}
