import type { ActivityAccess } from "@origin-companion/shared";

type BadgeStatus = "success" | "warning" | "danger" | "info" | "neutral";

/** Compact time left: "2d 4h", "3h 12m", "8m", "under 1m"; "ended" once past. */
export function formatTimeLeft(iso: string, now: number): string {
  const ms = Date.parse(iso) - now;
  if (!Number.isFinite(ms)) return "unknown";
  if (ms <= 0) return "ended";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "under 1m";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
  return `${rest}m`;
}

export const isLive = (iso: string, now: number) => Date.parse(iso) > now;

/** Badge for an activity's access, or null when the app tracks no requirement. */
export function accessBadge(access: ActivityAccess): { status: BadgeStatus; label: string } | null {
  switch (access.state) {
    case "met":
      return { status: "success", label: "Unlocked" };
    case "unmet":
      return { status: "danger", label: "Locked" };
    case "unknown":
      return { status: "neutral", label: "Not confirmed" };
    default:
      return null;
  }
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
