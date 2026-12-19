import type { Evidence, MasteryStatus, NodeStatus, QuestStatus } from "@origin-companion/shared";

type BadgeStatus = "success" | "warning" | "danger" | "info" | "neutral";

export const MASTERY_STATUS: Record<MasteryStatus, { label: string; badge: BadgeStatus }> = {
  mastered: { label: "Mastered", badge: "success" },
  "in-progress": { label: "In progress", badge: "warning" },
  "not-recorded": { label: "No XP recorded", badge: "neutral" },
};

export const NODE_STATUS: Record<NodeStatus, { label: string; badge: BadgeStatus }> = {
  complete: { label: "Complete", badge: "success" },
  "not-recorded": { label: "No record", badge: "neutral" },
};

export const QUEST_STATUS_OPTIONS: Array<{ value: QuestStatus | ""; label: string }> = [
  { value: "", label: "Not tracked" },
  { value: "not-started", label: "Not started" },
  { value: "in-progress", label: "In progress" },
  { value: "complete", label: "Complete" },
];

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  confirmed: "From your profile",
  inferred: "Inferred",
  manual: "Marked by you",
  unknown: "No evidence",
};

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}
