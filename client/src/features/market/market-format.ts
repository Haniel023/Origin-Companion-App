import type { MarketPlatform, MarketVariant } from "@origin-companion/shared";

export const PLATFORM_LABEL: Record<MarketPlatform, string> = {
  pc: "PC",
  ps4: "PlayStation",
  xbox: "Xbox",
  switch: "Nintendo Switch",
  mobile: "Mobile",
};

export const PLATFORMS = Object.keys(PLATFORM_LABEL) as MarketPlatform[];

const platinumFormat = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** Platinum amount with its unit, or a dash when there is no price. */
export function formatPlatinum(value: number | null): string {
  return value === null ? "—" : `${platinumFormat.format(value)} p`;
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
}

export function variantLabel(variant: MarketVariant): string {
  const parts = [variant.subtype ? capitalize(variant.subtype) : null, variant.rank !== null ? `Rank ${variant.rank}` : null];
  return parts.filter(Boolean).join(" · ") || "Any";
}

/** Stable string for a variant, used for select values and React keys. */
export function variantKey(variant: MarketVariant): string {
  return [variant.rank !== null ? `rank:${variant.rank}` : null, variant.subtype ? `subtype:${variant.subtype}` : null]
    .filter(Boolean)
    .join(",");
}

/** Reads a variant from URL parameters, ignoring malformed values. */
export function parseVariant(rank: string | null, subtype: string | null): MarketVariant | null {
  const parsedRank = rank !== null && /^\d{1,3}$/.test(rank) ? Number(rank) : null;
  const parsedSubtype = subtype !== null && /^[a-z0-9_]{1,40}$/.test(subtype) ? subtype : null;
  return parsedRank === null && parsedSubtype === null ? null : { rank: parsedRank, subtype: parsedSubtype };
}

/** Query parameters for a variant (rank and subtype can both apply). */
export function variantParams(variant: MarketVariant | null | undefined, params = new URLSearchParams()): URLSearchParams {
  if (variant?.rank !== null && variant?.rank !== undefined) params.set("rank", String(variant.rank));
  if (variant?.subtype) params.set("subtype", variant.subtype);
  return params;
}

/** Hours with one decimal under 10, whole hours above. */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return "—";
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const hours = minutes / 60;
  return `${hours < 10 ? Number(hours.toFixed(1)) : Math.round(hours)} h`;
}
