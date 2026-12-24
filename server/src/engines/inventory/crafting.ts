import type { CraftNode, CraftRequirement, CraftSource } from "@origin-companion/shared";
import { z } from "zod";

/**
 * Recipe trees from the WFCD game data. Only top-level recipes are published there: a Warframe lists
 * its blueprint, parts and resources, but not what each part costs to build. Below the target, only
 * equipment used as an ingredient (a weapon inside another weapon) is expanded. Resources that also
 * have a blueprint, such as Orokin Cells, are usually farmed, so they stay ingredients to obtain.
 */

export const MAX_DEPTH = 6;
const MAX_SOURCES = 3;

const EXPANDED_CATEGORIES = new Set(["Warframes", "Primary", "Secondary", "Melee", "Arch-Gun", "Arch-Melee", "Archwing", "Sentinels", "Pets"]);

/** Whether an item's own recipe is opened at this depth: always for a target, for equipment below it. */
export function expandsAt(category: string, depth: number): boolean {
    return depth === 0 || EXPANDED_CATEGORIES.has(category);
}

/** Part entries are named only "Chassis" or "Blueprint" in the game data; give them their item's name. */
function partName(item: RecipeItem, parentName: string | null): string {
    if (item.category !== "Components" || parentName === null || item.name.includes(parentName)) return item.name;
    return `${parentName} ${item.name}`;
}

const componentSchema = z.object({ uniqueName: z.string().min(1), itemCount: z.number().int().positive().catch(1).default(1) });
const dropSchema = z.object({ location: z.string().min(1), chance: z.number().nullable().optional().catch(null) });
const recipeSchema = z.object({
    components: z.array(z.unknown()).catch([]).default([]),
    buildPrice: z.number().nonnegative().catch(0).default(0),
    buildTime: z.number().nonnegative().catch(0).default(0),
    buildQuantity: z.number().int().positive().catch(1).default(1),
    tradable: z.boolean().optional().catch(undefined),
    drops: z.array(z.unknown()).catch([]).default([]),
});

function validEntries<T>(values: unknown[], schema: z.ZodType<T>): T[] {
    return values.flatMap((value) => {
        const parsed = schema.safeParse(value);
        return parsed.success ? [parsed.data] : [];
    });
}

export interface RecipeItem {
    uniqueName: string;
    name: string;
    category: string;
    components: Array<{ uniqueName: string; itemCount: number }>;
    buildPrice: number;
    buildTime: number;
    buildQuantity: number;
    tradable: boolean | null;
    drops: CraftSource[];
}

/** Reads the recipe fields from a stored game data entry; malformed parts are dropped. */
export function toRecipeItem(row: { uniqueName: string; name: string; category: string; tradable: boolean; data: string }): RecipeItem {
    let data: unknown = {};
    try {
        data = JSON.parse(row.data);
    } catch {
        data = {};
    }
    const parsed = recipeSchema.parse(typeof data === "object" && data !== null ? data : {});
    return {
        uniqueName: row.uniqueName,
        name: row.name,
        category: row.category,
        components: validEntries(parsed.components, componentSchema),
        buildPrice: parsed.buildPrice,
        buildTime: parsed.buildTime,
        buildQuantity: parsed.buildQuantity,
        tradable: parsed.tradable ?? row.tradable,
        drops: validEntries(parsed.drops, dropSchema)
            .map((drop) => ({ location: drop.location, chance: drop.chance ?? null }))
            .sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1)),
    };
}

export type RecipeLookup = (uniqueName: string) => RecipeItem | null;

/** Readable fallback for identifiers missing from the game data. */
export function nameFromIdentifier(uniqueName: string): string {
    const last = uniqueName.split("/").filter(Boolean).at(-1) ?? uniqueName;
    return last.replace(/([a-z])([A-Z])/g, "$1 $2");
}

/**
 * Expands a recipe for `count` copies. Crafts are rounded up by the recipe's output quantity.
 * Credits add up over the tree; foundry time is this step plus its slowest ingredient.
 */
export function buildTree(uniqueName: string, count: number, lookup: RecipeLookup, path: string[] = [], parentName: string | null = null): CraftNode {
    const item = lookup(uniqueName);
    const name = item ? partName(item, parentName) : nameFromIdentifier(uniqueName);
    const base = {
        uniqueName,
        name,
        category: item?.category ?? null,
        count,
        unknown: item === null,
    };
    if (!item || item.components.length === 0 || !expandsAt(item.category, path.length) || path.length >= MAX_DEPTH || path.includes(uniqueName)) {
        return { ...base, credits: 0, buildSeconds: 0, children: [], leaf: true };
    }
    const crafts = Math.ceil(count / item.buildQuantity);
    const children = item.components.map((component) =>
        buildTree(component.uniqueName, component.itemCount * crafts, lookup, [...path, uniqueName], name)
    );
    return {
        ...base,
        credits: item.buildPrice * crafts + children.reduce((sum, child) => sum + child.credits, 0),
        buildSeconds: item.buildTime + Math.max(0, ...children.map((child) => child.buildSeconds)),
        children,
        leaf: false,
    };
}

/** Leaf ingredients of several trees, combined and compared with what you recorded. */
export function combineRequirements(trees: CraftNode[], lookup: RecipeLookup, have: Map<string, number>): CraftRequirement[] {
    const needed = new Map<string, { node: CraftNode; count: number }>();
    const walk = (node: CraftNode) => {
        if (node.leaf) {
            const entry = needed.get(node.uniqueName);
            if (entry) entry.count += node.count;
            else needed.set(node.uniqueName, { node, count: node.count });
            return;
        }
        node.children.forEach(walk);
    };
    trees.forEach(walk);

    return [...needed.values()]
        .map(({ node, count }) => {
            const item = lookup(node.uniqueName);
            const owned = have.get(node.uniqueName);
            return {
                uniqueName: node.uniqueName,
                name: node.name,
                category: node.category,
                needed: count,
                have: owned ?? null,
                missing: Math.max(0, count - (owned ?? 0)),
                tradable: item?.tradable ?? null,
                sources: [...(item?.drops ?? [])].sort((a, b) => (b.chance ?? -1) - (a.chance ?? -1)).slice(0, MAX_SOURCES),
            };
        })
        .sort((a, b) => Number(b.missing > 0) - Number(a.missing > 0) || a.name.localeCompare(b.name));
}
