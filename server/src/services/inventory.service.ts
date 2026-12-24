import type {
    BuildGuide,
    CraftPlanView,
    CraftTargetUpdate,
    InventoryEntry,
    InventoryUpdate,
    InventoryView,
} from "@origin-companion/shared";

import { ALL_GUIDE_MOD_NAMES, assembleGuide, buildKindFor, type ModRow } from "../engines/inventory/build-guide.js";
import { buildTree, combineRequirements, expandsAt, MAX_DEPTH, nameFromIdentifier, toRecipeItem, type RecipeItem } from "../engines/inventory/crafting.js";
import type { InventoryRepository } from "../repositories/inventory.repository.js";
import { badRequest, notFound } from "../utils/http-error.js";
import type { AccountService } from "./account.service.js";
import type { GameDataService } from "./game-data.service.js";

export const INVENTORY_LIMIT = 2000;
export const CRAFT_TARGET_LIMIT = 25;

export interface InventoryServiceDeps {
    repository: InventoryRepository;
    gameData: Pick<GameDataService, "getRawItems" | "findByNames" | "fetchedAt">;
    account: Pick<AccountService, "getProfileView">;
}

export interface InventoryService {
    getInventory(): Promise<InventoryView>;
    setItem(update: InventoryUpdate): Promise<InventoryEntry | null>;
    getCraftPlan(): Promise<CraftPlanView>;
    setTarget(update: CraftTargetUpdate): Promise<CraftPlanView>;
    getBuildGuide(uniqueName: string): Promise<BuildGuide | null>;
}

export function createInventoryService(deps: InventoryServiceDeps): InventoryService {
    const { repository, gameData, account } = deps;

    async function namesFor(uniqueNames: string[]) {
        const rows = uniqueNames.length > 0 ? await gameData.getRawItems(uniqueNames) : [];
        return new Map(rows.map((row) => [row.uniqueName, row]));
    }

    async function requireKnown(uniqueName: string) {
        if ((await gameData.fetchedAt()) === null) throw badRequest("Download the game data in the Codex first.");
        const [row] = await gameData.getRawItems([uniqueName]);
        if (!row) throw notFound("That item is not in the game data.");
        return row;
    }

    /** Loads every recipe reachable from the roots, one level per query. */
    async function loadRecipes(roots: string[]): Promise<Map<string, RecipeItem>> {
        const recipes = new Map<string, RecipeItem>();
        const missing = new Set<string>();
        let frontier = [...new Set(roots)];
        for (let depth = 0; depth <= MAX_DEPTH && frontier.length > 0; depth += 1) {
            const rows = await gameData.getRawItems(frontier);
            const found = new Set(rows.map((row) => row.uniqueName));
            for (const id of frontier) if (!found.has(id)) missing.add(id);
            const next = new Set<string>();
            for (const row of rows) {
                const recipe = toRecipeItem(row);
                recipes.set(row.uniqueName, recipe);
                if (!expandsAt(recipe.category, depth)) continue;
                for (const component of recipe.components) {
                    if (!recipes.has(component.uniqueName) && !missing.has(component.uniqueName)) next.add(component.uniqueName);
                }
            }
            frontier = [...next].filter((id) => !recipes.has(id));
        }
        return recipes;
    }

    async function getCraftPlan(): Promise<CraftPlanView> {
        const [targets, items, fetchedAt] = await Promise.all([repository.listTargets(), repository.listItems(), gameData.fetchedAt()]);
        const recipes = await loadRecipes(targets.map((target) => target.uniqueName));
        const lookup = (id: string) => recipes.get(id) ?? null;
        const trees = targets.map((target) => ({
            uniqueName: target.uniqueName,
            name: recipes.get(target.uniqueName)?.name ?? nameFromIdentifier(target.uniqueName),
            count: target.count,
            tree: buildTree(target.uniqueName, target.count, lookup),
        }));
        const have = new Map(items.map((item) => [item.uniqueName, item.quantity]));
        const notes = [
            "Recipes come from the community game data, which lists each item's own recipe but not what its parts (for example a Warframe's Chassis) cost to build. Part blueprints show here as ingredients to obtain.",
            "Resources that also have a blueprint, such as Orokin Cells, are listed as ingredients; plan one on its own to see its recipe.",
            "Foundry times assume you build ingredients in parallel; credits include every recipe in the tree.",
        ];
        if (trees.some((target) => target.tree.leaf)) {
            notes.push("Some targets have no recipe in the game data: they are bought, traded or rewarded instead.");
        }
        return {
            targets: trees,
            requirements: combineRequirements(
                trees.map((target) => target.tree),
                lookup,
                have
            ),
            credits: trees.reduce((sum, target) => sum + target.tree.credits, 0),
            longestBuildSeconds: Math.max(0, ...trees.map((target) => target.tree.buildSeconds)),
            notes,
            gameDataAvailable: fetchedAt !== null,
        };
    }

    return {
        async getInventory() {
            const [items, fetchedAt] = await Promise.all([repository.listItems(), gameData.fetchedAt()]);
            const names = await namesFor(items.map((item) => item.uniqueName));
            let masteredItems: number | null = null;
            let profileSyncedAt: string | null = null;
            try {
                const view = await account.getProfileView();
                masteredItems = view.profile.masteryXp.available ? view.profile.masteryXp.itemCount : null;
                profileSyncedAt = view.snapshot.lastConfirmedAt;
            } catch {
                // No profile yet: the inventory is manual only.
            }
            return {
                entries: items.map((item) => {
                    const row = names.get(item.uniqueName);
                    return {
                        uniqueName: item.uniqueName,
                        name: row?.name ?? nameFromIdentifier(item.uniqueName),
                        category: row?.category ?? null,
                        quantity: item.quantity,
                        updatedAt: item.updatedAt.toISOString(),
                    };
                }),
                masteredItems,
                profileSyncedAt,
                gameDataAvailable: fetchedAt !== null,
            };
        },

        async setItem(update) {
            const row = await requireKnown(update.uniqueName);
            if (update.quantity > 0 && (await repository.countItems()) >= INVENTORY_LIMIT) {
                const existing = (await repository.listItems()).some((item) => item.uniqueName === update.uniqueName);
                if (!existing) throw badRequest(`The inventory holds up to ${INVENTORY_LIMIT} entries.`);
            }
            const stored = await repository.setItem(update.uniqueName, update.quantity);
            return stored
                ? { uniqueName: stored.uniqueName, name: row.name, category: row.category, quantity: stored.quantity, updatedAt: stored.updatedAt.toISOString() }
                : null;
        },

        getCraftPlan,

        async setTarget(update) {
            await requireKnown(update.uniqueName);
            if (update.count > 0 && (await repository.countTargets()) >= CRAFT_TARGET_LIMIT) {
                const existing = (await repository.listTargets()).some((target) => target.uniqueName === update.uniqueName);
                if (!existing) throw badRequest(`The crafting plan holds up to ${CRAFT_TARGET_LIMIT} items.`);
            }
            await repository.setTarget(update.uniqueName, update.count);
            return getCraftPlan();
        },

        async getBuildGuide(uniqueName) {
            const row = await requireKnown(uniqueName);
            const kind = buildKindFor(row.category, row.type);
            if (!kind) return null;
            const [mods, items] = await Promise.all([gameData.findByNames("Mods", ALL_GUIDE_MOD_NAMES), repository.listItems()]);
            const modsByName = new Map<string, ModRow[]>();
            for (const mod of mods) modsByName.set(mod.name, [...(modsByName.get(mod.name) ?? []), mod]);
            return assembleGuide(row, kind, modsByName, new Set(items.map((item) => item.uniqueName)));
        },
    };
}
