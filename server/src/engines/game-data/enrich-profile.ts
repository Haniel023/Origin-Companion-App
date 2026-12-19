import type { NormalizedProfile, ProfileItemXp } from "@origin-companion/shared";

import { summarizeItems } from "../profile/normalize-profile.js";
import { DEFAULT_MAX_RANK, familyFromMetadata } from "./game-items.js";

export interface ItemMetadata {
    name: string;
    category: string;
    type: string | null;
    masterable: boolean;
    maxLevelCap: number | null;
}

/**
 * Replaces identifier-derived names and families with official metadata
 * where an item is known, and raw syndicate tags with reference names.
 * Unknown entries keep their inferred values and stay marked as such.
 * Pure: the stored normalized profile is not changed.
 */
export function enrichProfile(
    profile: NormalizedProfile,
    metadata: Map<string, ItemMetadata>,
    syndicateNames: Map<string, string> = new Map()
): { profile: NormalizedProfile; matched: number } {
    const syndicates = profile.syndicates.available
        ? {
              ...profile.syndicates,
              entries: profile.syndicates.entries.map((entry) => {
                  const name = entry.nameVerified ? undefined : syndicateNames.get(entry.tag);
                  return name ? { ...entry, name, nameVerified: true } : entry;
              }),
          }
        : profile.syndicates;

    if (!profile.masteryXp.available) {
        return { profile: { ...profile, syndicates }, matched: 0 };
    }

    let matched = 0;
    const items: ProfileItemXp[] = profile.masteryXp.items.map((item) => {
        const known = metadata.get(item.itemType);
        if (!known) {
            return item;
        }

        matched += 1;
        return {
            ...item,
            name: known.name,
            nameSource: "metadata",
            family: familyFromMetadata(known.category, known.type),
            maxRank: known.masterable ? (known.maxLevelCap ?? DEFAULT_MAX_RANK) : null,
        };
    });

    return { profile: { ...profile, masteryXp: summarizeItems(items), syndicates }, matched };
}
