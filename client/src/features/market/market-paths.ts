import type { MarketVariant } from "@origin-companion/shared";

import { variantParams } from "./market-format";

/** Market page link for an item, optionally at a rank and/or subtype. */
export function marketItemPath(slug: string, variant?: MarketVariant | null): string {
  return `/market?${variantParams(variant, new URLSearchParams({ item: slug })).toString()}`;
}
