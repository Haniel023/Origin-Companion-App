import type { SessionFocus, SessionMinutes } from "@origin-companion/shared";

export const SESSION_LENGTHS: SessionMinutes[] = [30, 60, 120, 180];

export const SESSION_FOCUS_OPTIONS: Array<{ value: SessionFocus; label: string; description: string }> = [
  { value: "balanced", label: "Balanced", description: "Your top-ranked objectives." },
  { value: "platinum", label: "Platinum", description: "Objectives that lead to things you can trade." },
  { value: "mastery", label: "Mastery", description: "Progress toward your next Mastery Rank." },
  { value: "power", label: "Power", description: "Combat strength and endgame access." },
  { value: "story", label: "Story", description: "Quests and story systems." },
  { value: "relaxed", label: "Relaxed", description: "Fewer, easier steps with time left free." },
];

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
