import type {
    ItemFamily,
    MissionTierSummary,
    NormalizedProfile,
    ProfileIntrinsic,
    ProfileItemXp,
    ProfileSyndicate,
} from "@origin-companion/shared";
import { z } from "zod";

import type { RawProfile } from "../../integrations/warframe-profile/profile-document.js";
import {
    cleanDisplayName,
    humanizeIdentifier,
    inferItemFamily,
    intrinsicSkill,
    syndicateName,
} from "./identifiers.js";

/** Bump when the normalized output changes; stored snapshots are re-normalized on read. */
export const NORMALIZER_VERSION = 3;

const TOP_ITEM_COUNT = 12;
const FAMILY_ORDER: ItemFamily[] = ["warframe", "weapon", "companion", "archwing", "necramech", "other"];

const finiteNumber = z.number().refine(Number.isFinite);
const nonNegativeInt = z.number().int().nonnegative();

const xpInfoEntrySchema = z.object({ ItemType: z.string().min(1), XP: finiteNumber });
const missionEntrySchema = z.object({
    Tag: z.string().min(1),
    Completes: finiteNumber.optional(),
    Tier: finiteNumber.optional(),
});
const affiliationEntrySchema = z.object({
    Tag: z.string().min(1),
    Standing: finiteNumber.optional(),
    Title: finiteNumber.optional(),
});

/** Parses each array element on its own; returns valid entries and the skipped count. */
function parseEntries<T>(value: unknown, schema: z.ZodType<T>): { entries: T[]; skipped: number } | null {
    if (!Array.isArray(value)) {
        return null;
    }

    const entries: T[] = [];
    let skipped = 0;

    for (const item of value) {
        const result = schema.safeParse(item);
        if (result.success) {
            entries.push(result.data);
        } else {
            skipped += 1;
        }
    }

    return { entries, skipped };
}

function readNumber(source: Record<string, unknown> | undefined, key: string): number | null {
    const result = finiteNumber.safeParse(source?.[key]);
    return result.success ? result.data : null;
}

function countOf(count: number, singular: string, pluralForm: string): string {
    return `${count} ${count === 1 ? singular : pluralForm}`;
}

function normalizeMasteryXp(xpInfo: unknown, warnings: string[]): NormalizedProfile["masteryXp"] {
    const parsed = parseEntries(xpInfo, xpInfoEntrySchema);

    if (!parsed) {
        if (xpInfo !== undefined) {
            warnings.push("Mastery XP data had an unexpected shape and was ignored.");
        }
        return { available: false, itemCount: 0, totalXp: 0, families: [], topItems: [], items: [] };
    }

    if (parsed.skipped > 0) {
        warnings.push(`Skipped ${countOf(parsed.skipped, "mastery XP entry", "mastery XP entries")} with an unexpected shape.`);
    }

    // Duplicate identifiers keep their highest XP.
    const xpByItem = new Map<string, number>();
    for (const { ItemType, XP } of parsed.entries) {
        xpByItem.set(ItemType, Math.max(xpByItem.get(ItemType) ?? 0, Math.max(0, XP)));
    }

    const items: ProfileItemXp[] = [...xpByItem]
        .map(([itemType, xp]) => ({
            itemType,
            name: humanizeIdentifier(itemType),
            nameSource: "identifier" as const,
            family: inferItemFamily(itemType),
            xp,
            maxRank: null,
        }))
        .sort((a, b) => b.xp - a.xp || a.itemType.localeCompare(b.itemType));

    return summarizeItems(items);
}

/** Builds the mastery XP summary from a full item list (also used after metadata enrichment). */
export function summarizeItems(items: ProfileItemXp[]): NormalizedProfile["masteryXp"] {
    const sorted = [...items].sort((a, b) => b.xp - a.xp || a.itemType.localeCompare(b.itemType));

    const families = FAMILY_ORDER.map((family) => {
        const members = sorted.filter((item) => item.family === family);
        return {
            family,
            count: members.length,
            totalXp: members.reduce((sum, item) => sum + item.xp, 0),
        };
    }).filter((summary) => summary.count > 0);

    return {
        available: true,
        itemCount: sorted.length,
        totalXp: sorted.reduce((sum, item) => sum + item.xp, 0),
        families,
        topItems: sorted.slice(0, TOP_ITEM_COUNT),
        items: sorted,
    };
}

function normalizeMissions(missions: unknown, warnings: string[]): NormalizedProfile["missions"] {
    const parsed = parseEntries(missions, missionEntrySchema);

    if (!parsed) {
        if (missions !== undefined) {
            warnings.push("Mission data had an unexpected shape and was ignored.");
        }
        return { available: false, tiers: [], junctionsCompleted: 0, entries: [] };
    }

    if (parsed.skipped > 0) {
        warnings.push(`Skipped ${countOf(parsed.skipped, "mission entry", "mission entries")} with an unexpected shape.`);
    }

    // Keyed by tier, then tag; duplicate entries keep their highest completion count.
    const byTier = new Map<number | null, Map<string, number | null>>();

    for (const { Tag, Completes, Tier } of parsed.entries) {
        const tier = Tier ?? null;
        const tags = byTier.get(tier) ?? new Map<string, number | null>();
        const previous = tags.get(Tag);
        const completes = Completes ?? null;

        tags.set(
            Tag,
            previous === undefined || previous === null ? completes : Math.max(previous, completes ?? 0)
        );
        byTier.set(tier, tags);
    }

    const tiers: MissionTierSummary[] = [...byTier]
        .map(([tier, tags]) => ({
            tier,
            recordedTags: tags.size,
            completedTags: [...tags.values()].filter((count) => count !== null && count > 0).length,
        }))
        .sort((a, b) => (a.tier ?? -1) - (b.tier ?? -1));

    const baseTier = byTier.get(null);
    const junctionsCompleted = baseTier
        ? [...baseTier].filter(([tag, count]) => /Junction$/.test(tag) && count !== null && count > 0).length
        : 0;

    const entries = [...byTier]
        .flatMap(([tier, tags]) => [...tags].map(([tag, completes]) => ({ tag, tier, completes })))
        .sort((a, b) => (a.tier ?? -1) - (b.tier ?? -1) || a.tag.localeCompare(b.tag));

    return { available: true, tiers, junctionsCompleted, entries };
}

function normalizeSyndicates(affiliations: unknown, warnings: string[]): NormalizedProfile["syndicates"] {
    const parsed = parseEntries(affiliations, affiliationEntrySchema);

    if (!parsed) {
        if (affiliations !== undefined) {
            warnings.push("Syndicate data had an unexpected shape and was ignored.");
        }
        return { available: false, entries: [] };
    }

    if (parsed.skipped > 0) {
        warnings.push(`Skipped ${countOf(parsed.skipped, "syndicate entry", "syndicate entries")} with an unexpected shape.`);
    }

    const byTag = new Map<string, ProfileSyndicate>();

    for (const { Tag, Standing, Title } of parsed.entries) {
        const { name, verified } = syndicateName(Tag);
        byTag.set(Tag, {
            tag: Tag,
            name,
            nameVerified: verified,
            standing: Standing ?? null,
            rank: Title ?? null,
        });
    }

    const entries = [...byTag.values()].sort(
        (a, b) =>
            Math.abs(b.rank ?? 0) - Math.abs(a.rank ?? 0) ||
            Math.abs(b.standing ?? 0) - Math.abs(a.standing ?? 0) ||
            a.name.localeCompare(b.name)
    );

    return { available: true, entries };
}

function normalizeIntrinsics(skills: unknown, warnings: string[]): NormalizedProfile["intrinsics"] {
    if (skills === undefined) {
        return { available: false, entries: [] };
    }

    if (typeof skills !== "object" || skills === null || Array.isArray(skills)) {
        warnings.push("Intrinsics data had an unexpected shape and was ignored.");
        return { available: false, entries: [] };
    }

    const entries: ProfileIntrinsic[] = [];

    for (const [key, value] of Object.entries(skills)) {
        const skill = intrinsicSkill(key);
        const rank = nonNegativeInt.safeParse(value);
        if (skill && rank.success) {
            entries.push({ key, tree: skill.tree, label: skill.label, rank: rank.data });
        }
    }

    entries.sort((a, b) => a.tree.localeCompare(b.tree) || a.label.localeCompare(b.label));

    return { available: true, entries };
}

/**
 * Turns raw profile viewing data into evidence-labelled facts. Deterministic
 * and side-effect free. Missing data stays `null` / unavailable; it is never
 * reported as zero.
 */
export function normalizeProfile(raw: RawProfile): NormalizedProfile {
    const warnings: string[] = [];
    const [result = {}] = raw.Results;

    if (raw.Results.length > 1) {
        warnings.push(`The profile contained ${raw.Results.length} result entries; only the first was read.`);
    }

    const displayName = typeof result["DisplayName"] === "string" ? cleanDisplayName(result["DisplayName"]) : null;
    const masteryRank = nonNegativeInt.safeParse(result["PlayerLevel"]);

    const loadout = result["LoadOutInventory"];
    const xpInfo =
        typeof loadout === "object" && loadout !== null
            ? (loadout as Record<string, unknown>)["XPInfo"]
            : undefined;

    const stats = raw.Stats;

    return {
        displayName,
        masteryRank: masteryRank.success ? masteryRank.data : null,
        stats: {
            missionsCompleted: readNumber(stats, "MissionsCompleted"),
            missionsFailed: readNumber(stats, "MissionsFailed"),
            missionsQuit: readNumber(stats, "MissionsQuit"),
            missionsInterrupted: readNumber(stats, "MissionsInterrupted"),
            timePlayedSec: readNumber(stats, "TimePlayedSec"),
            deaths: readNumber(stats, "Deaths"),
        },
        masteryXp: normalizeMasteryXp(xpInfo, warnings),
        missions: normalizeMissions(result["Missions"], warnings),
        syndicates: normalizeSyndicates(result["Affiliations"], warnings),
        intrinsics: normalizeIntrinsics(result["PlayerSkills"], warnings),
        warnings,
    };
}
