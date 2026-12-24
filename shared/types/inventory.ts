/**
 * Inventory, crafting plan and build basics. The public profile does not list what you own, so the
 * inventory is what you record yourself; mastery XP only shows what you used at some point.
 */

export interface InventoryEntry {
    uniqueName: string;
    name: string;
    category: string | null;
    /** How many you have, as you recorded it. */
    quantity: number;
    updatedAt: string;
}

export interface InventoryView {
    entries: InventoryEntry[];
    /** Items with mastery XP in the last profile sync: used at some point, not proof of ownership. */
    masteredItems: number | null;
    profileSyncedAt: string | null;
    gameDataAvailable: boolean;
}

export interface InventoryUpdate {
    uniqueName: string;
    /** 0 removes the entry. */
    quantity: number;
}

export interface CraftSource {
    location: string;
    /** Percent chance (0–100). */
    chance: number | null;
}

/** One step of a recipe tree. Leaves are things you farm, buy or already have. */
export interface CraftNode {
    uniqueName: string;
    name: string;
    category: string | null;
    /** How many this step needs in total. */
    count: number;
    /** Credits for crafting this step and everything under it. */
    credits: number;
    /** Foundry time for this step plus its slowest ingredient, in seconds. */
    buildSeconds: number;
    children: CraftNode[];
    /** No recipe in the game data: farm, buy or trade it. */
    leaf: boolean;
    /** True when the item is not in the local game data at all. */
    unknown: boolean;
}

export interface CraftRequirement {
    uniqueName: string;
    name: string;
    category: string | null;
    /** Needed across every target in the plan. */
    needed: number;
    /** What you recorded in the inventory; null when you have not tracked it. */
    have: number | null;
    /** needed − have, or needed when not tracked. */
    missing: number;
    tradable: boolean | null;
    sources: CraftSource[];
}

export interface CraftTarget {
    uniqueName: string;
    name: string;
    count: number;
    tree: CraftNode;
}

export interface CraftPlanView {
    targets: CraftTarget[];
    /** Every leaf ingredient, combined across targets. */
    requirements: CraftRequirement[];
    credits: number;
    /** The slowest target's foundry time, in seconds. Parts can be built in parallel. */
    longestBuildSeconds: number;
    notes: string[];
    gameDataAvailable: boolean;
}

export interface CraftTargetUpdate {
    uniqueName: string;
    /** 0 removes the target. */
    count: number;
}

export type BuildKind = "warframe" | "rifle" | "shotgun" | "pistol" | "melee";

export interface BuildGuideMod {
    uniqueName: string;
    name: string;
    /** What the mod is for in the build, e.g. "Base damage". */
    role: string;
    /** The mod's effect at max rank, from the game data. */
    effect: string | null;
    /** True when your inventory lists it; null when you have not recorded it (not "missing"). */
    owned: boolean | null;
}

export interface BuildGuide {
    uniqueName: string;
    itemName: string;
    kind: BuildKind;
    kindLabel: string;
    principles: string[];
    mods: BuildGuideMod[];
    sources: Array<{ label: string; url: string }>;
}
