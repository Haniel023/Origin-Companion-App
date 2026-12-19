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
 * where an item is known. Unknown items keep their inferred values and stay
 * marked as such. Pure: the stored normalized profile is not changed.
 */
export function enrichProfile(
    profile: NormalizedProfile,
    metadata: Map<string, ItemMetadata>
): { profile: NormalizedProfile; matched: number } {
    if (!profile.masteryXp.available) {
        return { profile, matched: 0 };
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

    return { profile: { ...profile, masteryXp: summarizeItems(items) }, matched };
}
