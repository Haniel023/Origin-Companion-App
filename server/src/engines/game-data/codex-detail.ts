import type {
    CodexComponent,
    CodexDrop,
    CodexItemDetail,
    CodexItemSummary,
    CodexRelicReward,
    CodexStat,
} from "@origin-companion/shared";
import { z } from "zod";

import { DEFAULT_MAX_RANK } from "./game-items.js";

/** The stored columns the detail builder needs. */
export interface StoredGameItem {
    uniqueName: string;
    name: string;
    category: string;
    type: string | null;
    detail: string | null;
    description: string | null;
    masterable: boolean;
    masteryReq: number | null;
    maxLevelCap: number | null;
    tradable: boolean;
    isPrime: boolean;
    vaulted: boolean | null;
    wikiUrl: string | null;
    releaseDate: string | null;
    data: string;
}

const MAX_DROPS = 25;
const MAX_COMPONENT_DROPS = 8;
const MAX_USED_IN = 20;

const dropSchema = z.object({
    location: z.string().min(1),
    chance: z.number().nullable().optional().catch(null),
    rarity: z.string().nullable().optional().catch(null),
});
const componentRefSchema = z.object({ uniqueName: z.string().min(1), itemCount: z.number().optional().catch(1) });
const rewardSchema = z.object({
    chance: z.number().nullable().optional().catch(null),
    rarity: z.string().nullable().optional().catch(null),
    item: z.object({ name: z.string().min(1), uniqueName: z.string().optional() }),
});
const abilitySchema = z.object({ name: z.string().min(1), description: z.string().optional() });
const levelStatsSchema = z.array(z.object({ stats: z.array(z.string()) }));

function listOf<T>(value: unknown, schema: z.ZodType<T>): T[] {
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry) => {
        const result = schema.safeParse(entry);
        return result.success ? [result.data] : [];
    });
}

function parseData(item: StoredGameItem): Record<string, unknown> {
    try {
        const value = JSON.parse(item.data) as unknown;
        return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
    } catch {
        return {};
    }
}

/** Game text sometimes carries markup such as "<DT_FIRE_COLOR>"; keep the words only. */
function cleanText(text: string): string {
    return text.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function toDrops(value: unknown): { drops: CodexDrop[]; total: number } {
    const drops = listOf(value, dropSchema)
        .map((drop) => ({ location: drop.location, chance: drop.chance ?? null, rarity: drop.rarity ?? null }))
        .sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1) || a.location.localeCompare(b.location));
    return { drops, total: drops.length };
}

const number = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;

function percent(value: number): string {
    return `${Math.round(value * 1000) / 10}%`;
}

function round(value: number, digits = 2): string {
    return String(Math.round(value * 10 ** digits) / 10 ** digits);
}

function statsFor(item: StoredGameItem, data: Record<string, unknown>): CodexStat[] {
    const stats: CodexStat[] = [];
    const add = (label: string, value: string | null) => {
        if (value !== null) stats.push({ label, value });
    };
    const n = (key: string) => number(data[key]);

    if (item.category === "Warframes" || item.category === "Archwing" || item.category === "Sentinels") {
        add("Health", n("health")?.toString() ?? null);
        add("Shield", n("shield")?.toString() ?? null);
        add("Armor", n("armor")?.toString() ?? null);
        add("Energy", n("power")?.toString() ?? null);
        add("Sprint speed", n("sprintSpeed") === null ? null : round(n("sprintSpeed")!));
    } else if (n("totalDamage") !== null || n("criticalChance") !== null) {
        add("Total damage", n("totalDamage") === null ? null : round(n("totalDamage")!, 1));
        add("Critical chance", n("criticalChance") === null ? null : percent(n("criticalChance")!));
        add("Critical multiplier", n("criticalMultiplier") === null ? null : `${round(n("criticalMultiplier")!, 1)}×`);
        add("Status chance", n("procChance") === null ? null : percent(n("procChance")!));
        add("Fire rate", n("fireRate") === null ? null : round(n("fireRate")!));
        add("Magazine", n("magazineSize")?.toString() ?? null);
        add("Reload", n("reloadTime") === null ? null : `${round(n("reloadTime")!, 1)} s`);
        add("Trigger", typeof data["trigger"] === "string" ? data["trigger"] : null);
        add("Riven disposition", n("disposition") === null ? null : `${n("disposition")} / 5`);
    } else if (item.category === "Mods") {
        add("Polarity", typeof data["polarity"] === "string" ? data["polarity"] : null);
        add("Rarity", typeof data["rarity"] === "string" ? data["rarity"] : null);
        add("Base drain", n("baseDrain")?.toString() ?? null);
        add("Compatible with", typeof data["compatName"] === "string" ? data["compatName"] : null);
    } else if (item.category === "Arcanes") {
        add("Rarity", typeof data["rarity"] === "string" ? data["rarity"] : null);
    } else if (item.category === "Node") {
        add("System", typeof data["systemName"] === "string" ? data["systemName"] : null);
        const min = n("minEnemyLevel");
        const max = n("maxEnemyLevel");
        add("Enemy level", min !== null && max !== null ? `${min}–${max}` : null);
    }

    return stats;
}

function maxRankFor(item: StoredGameItem, data: Record<string, unknown>): number | null {
    if (item.category === "Mods") return number(data["fusionLimit"]);
    if (item.category === "Arcanes") {
        const levels = levelStatsSchema.safeParse(data["levelStats"]);
        return levels.success && levels.data.length > 0 ? levels.data.length - 1 : null;
    }
    if (item.masterable) return item.maxLevelCap ?? DEFAULT_MAX_RANK;
    return null;
}

export function toCodexSummary(item: Omit<StoredGameItem, "data" | "description" | "wikiUrl" | "releaseDate" | "maxLevelCap">): CodexItemSummary {
    return {
        uniqueName: item.uniqueName,
        name: item.name,
        category: item.category,
        type: item.type,
        detail: item.detail,
        masteryReq: item.masteryReq,
        masterable: item.masterable,
        tradable: item.tradable,
        isPrime: item.isPrime,
        vaulted: item.vaulted,
    };
}

/**
 * Builds the Codex view of an item. `related` must contain the item's
 * components and parents (by identifier) when they exist locally.
 */
export function toCodexDetail(
    item: StoredGameItem,
    related: Map<string, StoredGameItem>,
    source: CodexItemDetail["source"]
): CodexItemDetail {
    const data = parseData(item);
    const { drops, total } = toDrops(data["drops"]);

    const components: CodexComponent[] = listOf(data["components"], componentRefSchema).map((ref) => {
        const component = related.get(ref.uniqueName);
        const componentDrops = component ? toDrops(parseData(component)["drops"]) : { drops: [], total: 0 };
        return {
            uniqueName: ref.uniqueName,
            name: component?.name ?? ref.uniqueName.split("/").at(-1) ?? ref.uniqueName,
            count: ref.itemCount ?? 1,
            drops: componentDrops.drops.slice(0, MAX_COMPONENT_DROPS),
            totalDrops: componentDrops.total,
        };
    });

    const relicRewards: CodexRelicReward[] = listOf(data["rewards"], rewardSchema)
        .map((reward) => ({
            uniqueName: reward.item.uniqueName ?? null,
            name: reward.item.name,
            chance: reward.chance ?? null,
            rarity: reward.rarity ?? null,
        }))
        .sort((a, b) => (a.chance ?? 0) - (b.chance ?? 0) || a.name.localeCompare(b.name));

    const parents = Array.isArray(data["parentUniqueNames"])
        ? data["parentUniqueNames"].filter((value): value is string => typeof value === "string")
        : [];
    const usedIn = parents
        .map((uniqueName) => ({ uniqueName, name: related.get(uniqueName)?.name ?? null }))
        .filter((parent): parent is { uniqueName: string; name: string } => parent.name !== null)
        .slice(0, MAX_USED_IN);

    const levels = levelStatsSchema.safeParse(data["levelStats"]);
    // Effect text may contain literal "\\n" sequences as well as real line breaks.
    const maxRankEffects =
        levels.success && levels.data.length > 0
            ? levels.data
                  .at(-1)!
                  .stats.flatMap((stat) => stat.split(/\\n|\n/))
                  .map(cleanText)
                  .filter((line, index, lines) => line.length > 0 && lines.indexOf(line) === index)
            : [];

    return {
        ...toCodexSummary(item),
        description: item.description ? cleanText(item.description) : null,
        maxRank: maxRankFor(item, data),
        releaseDate: item.releaseDate,
        wikiUrl: item.wikiUrl,
        stats: statsFor(item, data),
        abilities: listOf(data["abilities"], abilitySchema).map((ability) => ({
            name: ability.name,
            description: ability.description ? cleanText(ability.description) : null,
        })),
        maxRankEffects,
        drops: drops.slice(0, MAX_DROPS),
        totalDrops: total,
        components,
        relicRewards,
        usedIn,
        source,
    };
}

/** Identifiers of the items a detail view needs besides the item itself. */
export function relatedIdentifiers(item: StoredGameItem): string[] {
    const data = parseData(item);
    const components = listOf(data["components"], componentRefSchema).map((ref) => ref.uniqueName);
    const parents = Array.isArray(data["parentUniqueNames"])
        ? data["parentUniqueNames"].filter((value): value is string => typeof value === "string")
        : [];
    return [...components, ...parents.slice(0, MAX_USED_IN * 2)];
}
