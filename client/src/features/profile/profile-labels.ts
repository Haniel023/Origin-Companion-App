import type { IntrinsicTree, ItemFamily } from "@origin-companion/shared";

export const FAMILY_LABELS: Record<ItemFamily, string> = {
  warframe: "Warframes",
  weapon: "Weapons",
  companion: "Companions",
  archwing: "Archwing",
  necramech: "Necramechs",
  other: "Other",
};

export const INTRINSIC_TREE_LABELS: Record<IntrinsicTree, string> = {
  railjack: "Railjack",
  drifter: "Drifter",
};

/** Both intrinsic trees currently cap each skill at rank 10. */
export const INTRINSIC_MAX_RANK = 10;

export function tierLabel(tier: number | null): string {
  return tier === null ? "Standard records" : `Tier ${tier} records`;
}
