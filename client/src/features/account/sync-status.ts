import type { AccountState, SyncErrorCode } from "@origin-companion/shared";

type BadgeStatus = "success" | "warning" | "danger" | "info" | "neutral";

export const SYNC_ERROR_TEXT: Record<SyncErrorCode, string> = {
  not_found: "Warframe's profile service no longer finds a public profile for this account.",
  throttled: "Warframe's profile service asked to slow down, so live sync is paused for a few hours.",
  timeout: "Warframe's profile service did not respond in time.",
  unavailable: "Warframe's profile service was unavailable.",
  invalid_response: "Warframe's profile service returned data that could not be read.",
  too_large: "Warframe's profile service returned an unexpectedly large response.",
  disabled: "Live sync is disabled on this server.",
};

/** Badge summarizing whether the account data can be trusted as current. */
export function syncBadge(state: AccountState): { status: BadgeStatus; label: string } {
  if (!state.connected) return { status: "neutral", label: "No account connected" };
  if (state.sync.status === "throttled") return { status: "warning", label: "Sync paused" };
  if (state.sync.status === "failed") return { status: "danger", label: "Sync failed" };
  if (state.sync.stale) return { status: "warning", label: "Data may be outdated" };
  return { status: "success", label: "Up to date" };
}

export function sourceLabel(source: "live" | "import"): string {
  return source === "live" ? "Live lookup" : "Imported file";
}
