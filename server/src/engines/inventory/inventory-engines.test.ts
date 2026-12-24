import { describe, expect, it } from "vitest";

import { assembleGuide, buildKindFor, chooseMod, cleanEffect, statAdvice, type ModRow } from "./build-guide.js";
import { buildTree, combineRequirements, nameFromIdentifier, toRecipeItem, type RecipeItem } from "./crafting.js";

/** Synthetic recipes; numbers are illustrative. */
const recipe = (uniqueName: string, name: string, extra: Partial<RecipeItem> = {}): RecipeItem => ({
    uniqueName,
    name,
    category: "Misc",
    components: [],
    buildPrice: 0,
    buildTime: 0,
    buildQuantity: 1,
    tradable: false,
    drops: [],
    ...extra,
});

const RECIPES = new Map<string, RecipeItem>([
    [
        "/Dual",
        recipe("/Dual", "Dual Sample", {
            category: "Secondary",
            components: [
                { uniqueName: "/Single", itemCount: 2 },
                { uniqueName: "/Cell", itemCount: 1 },
            ],
            buildPrice: 25_000,
            buildTime: 43_200,
        }),
    ],
    [
        "/Single",
        recipe("/Single", "Single Sample", {
            category: "Secondary",
            components: [
                { uniqueName: "/Single/Blueprint", itemCount: 1 },
                { uniqueName: "/Ferrite", itemCount: 500 },
            ],
            buildPrice: 15_000,
            buildTime: 86_400,
        }),
    ],
    ["/Single/Blueprint", recipe("/Single/Blueprint", "Single Sample Blueprint", { tradable: true, drops: [{ location: "Market", chance: null }] })],
    ["/Ferrite", recipe("/Ferrite", "Ferrite", { category: "Resources", drops: [{ location: "Mercury", chance: 50 }, { location: "Earth", chance: 60 }] })],
    ["/Cell", recipe("/Cell", "Orokin Cell", { category: "Resources", components: [{ uniqueName: "/Ferrite", itemCount: 50_000 }], buildPrice: 15_000 })],
    [
        "/Frame",
        recipe("/Frame", "Sample Frame", {
            category: "Warframes",
            components: [
                { uniqueName: "/Frame/Blueprint", itemCount: 1 },
                { uniqueName: "/Frame/Chassis", itemCount: 1 },
                { uniqueName: "/Prime/Chassis", itemCount: 1 },
            ],
        }),
    ],
    ["/Frame/Blueprint", recipe("/Frame/Blueprint", "Blueprint", { category: "Components" })],
    ["/Frame/Chassis", recipe("/Frame/Chassis", "Chassis", { category: "Components" })],
    ["/Prime/Chassis", recipe("/Prime/Chassis", "Sample Frame Chassis", { category: "Components" })],
    [
        "/Batch",
        recipe("/Batch", "Batch Sample", { components: [{ uniqueName: "/Ferrite", itemCount: 100 }], buildPrice: 500, buildTime: 60, buildQuantity: 3 }),
    ],
    ["/LoopA", recipe("/LoopA", "Loop A", { category: "Melee", components: [{ uniqueName: "/LoopB", itemCount: 1 }] })],
    ["/LoopB", recipe("/LoopB", "Loop B", { category: "Melee", components: [{ uniqueName: "/LoopA", itemCount: 1 }] })],
]);
const lookup = (id: string) => RECIPES.get(id) ?? null;

describe("crafting", () => {
    it("expands nested recipes with credits and the slowest path", () => {
        const tree = buildTree("/Dual", 1, lookup);

        expect(tree).toMatchObject({ name: "Dual Sample", count: 1, leaf: false, credits: 25_000 + 2 * 15_000, buildSeconds: 43_200 + 86_400 });
        expect(tree.children.map((child) => [child.name, child.count, child.leaf])).toEqual([
            ["Single Sample", 2, false],
            ["Orokin Cell", 1, true],
        ]);
        expect(tree.children[0]!.children.map((child) => [child.name, child.count])).toEqual([
            ["Single Sample Blueprint", 2],
            ["Ferrite", 1000],
        ]);
    });

    it("opens a resource's own recipe only when it is the target", () => {
        expect(buildTree("/Dual", 1, lookup).children[1]).toMatchObject({ name: "Orokin Cell", leaf: true, credits: 0 });
        expect(buildTree("/Cell", 2, lookup)).toMatchObject({ leaf: false, credits: 30_000, children: [{ name: "Ferrite", count: 100_000 }] });
    });

    it("names generic parts after their item", () => {
        expect(buildTree("/Frame", 1, lookup).children.map((child) => child.name)).toEqual(["Sample Frame Blueprint", "Sample Frame Chassis", "Sample Frame Chassis"]);
    });

    it("rounds crafts up by output quantity and stops on unknown items and loops", () => {
        expect(buildTree("/Batch", 4, lookup)).toMatchObject({ credits: 1000, children: [{ name: "Ferrite", count: 200 }] });
        expect(buildTree("/Missing/ThingBlueprint", 1, lookup)).toMatchObject({ leaf: true, unknown: true, name: "Thing Blueprint" });
        const loop = buildTree("/LoopA", 1, lookup);
        expect(loop.children[0]!.children[0]).toMatchObject({ uniqueName: "/LoopA", leaf: true });
    });

    it("combines leaves across targets and compares with what you recorded", () => {
        const requirements = combineRequirements([buildTree("/Dual", 1, lookup), buildTree("/Batch", 3, lookup)], lookup, new Map([["/Ferrite", 600], ["/Cell", 5]]));

        expect(requirements.map((entry) => [entry.name, entry.needed, entry.have, entry.missing])).toEqual([
            ["Ferrite", 1100, 600, 500],
            ["Single Sample Blueprint", 2, null, 2],
            ["Orokin Cell", 1, 5, 0],
        ]);
        expect(requirements[0]!.sources.map((source) => source.location)).toEqual(["Earth", "Mercury"]);
    });

    it("reads recipe fields leniently from stored entries", () => {
        const item = toRecipeItem({
            uniqueName: "/X",
            name: "X",
            category: "Primary",
            tradable: true,
            data: JSON.stringify({
                components: [{ uniqueName: "/A", itemCount: 2 }, { itemCount: 3 }, "junk", { uniqueName: "/B" }],
                buildPrice: "lots",
                buildTime: 60,
                drops: [{ location: "Somewhere", chance: 5 }, { chance: 9 }],
            }),
        });
        expect(item).toMatchObject({
            components: [
                { uniqueName: "/A", itemCount: 2 },
                { uniqueName: "/B", itemCount: 1 },
            ],
            buildPrice: 0,
            buildTime: 60,
            buildQuantity: 1,
            tradable: true,
            drops: [{ location: "Somewhere", chance: 5 }],
        });
        expect(toRecipeItem({ uniqueName: "/Y", name: "Y", category: "Misc", tradable: false, data: "not json" }).components).toEqual([]);
        expect(nameFromIdentifier("/Lotus/Types/Items/MiscItems/OrokinCell")).toBe("Orokin Cell");
    });
});

const mod = (uniqueName: string, name: string, detail: string | null, compatName: string, fusionLimit: number, stat: string): ModRow => ({
    uniqueName,
    name,
    detail,
    data: JSON.stringify({ compatName, fusionLimit, levelStats: [{ stats: ["+1%"] }, { stats: [stat] }] }),
});

describe("build basics", () => {
    it("matches item types to guides", () => {
        expect(buildKindFor("Warframes", "Warframe")).toBe("warframe");
        expect(buildKindFor("Warframes", "Necramech")).toBeNull();
        expect(buildKindFor("Primary", "Bow")).toBe("rifle");
        expect(buildKindFor("Primary", "Shotgun")).toBe("shotgun");
        expect(buildKindFor("Primary", "Companion Weapon")).toBeNull();
        expect(buildKindFor("Secondary", "Throwing")).toBe("pistol");
        expect(buildKindFor("Melee", "Melee")).toBe("melee");
        expect(buildKindFor("Mods", null)).toBeNull();
    });

    it("picks the standard mod, not beginner variants or other weapon classes", () => {
        const rows = [
            mod("/Beginner", "Serration", "Max rank 3 · Beginner variant", "Rifle", 3, "+40% Damage"),
            mod("/Standard", "Serration", "Max rank 10", "Rifle", 10, "+165% Damage"),
            mod("/Archgun", "Serration", "Max rank 10", "Archgun", 10, "+1% Damage"),
        ];
        expect(chooseMod(rows, "Rifle")).toMatchObject({ uniqueName: "/Standard", effect: "+165% Damage" });
        expect(chooseMod(rows, "Melee")).toBeNull();
        expect(cleanEffect("+90% <DT_FIRE_COLOR>Heat\n on hit")).toBe("+90% Heat on hit");
    });

    it("explains what the weapon's own stats favour", () => {
        expect(statAdvice("Sample", { criticalChance: 0.12, procChance: 0.26 })).toBe(
            "Sample has 12% critical chance and 26% status chance: lean on status and elemental mods."
        );
        expect(statAdvice("Sample", { criticalChance: 0.3, procChance: 0.1 })).toMatch(/lean on critical chance/);
        expect(statAdvice("Sample", { criticalChance: 0.25, procChance: 0.25 })).toMatch(/both critical and status/);
        expect(statAdvice("Sample", { criticalChance: null, procChance: 0.2 })).toBeNull();
    });

    it("assembles a guide with only mods found in the game data and owned only when recorded", () => {
        const mods = new Map<string, ModRow[]>([
            ["Serration", [mod("/Serration", "Serration", "Max rank 10", "Rifle", 10, "+165% Damage")]],
            ["Split Chamber", [mod("/SplitChamber", "Split Chamber", "Max rank 5", "Rifle", 5, "+90% Multishot")]],
        ]);
        const guide = assembleGuide(
            { uniqueName: "/Rifle", name: "Sample Rifle", data: JSON.stringify({ criticalChance: 0.3, procChance: 0.06 }) },
            "rifle",
            mods,
            new Set(["/Serration"])
        );

        expect(guide.mods).toEqual([
            { uniqueName: "/Serration", name: "Serration", role: "Base damage", effect: "+165% Damage", owned: true },
            { uniqueName: "/SplitChamber", name: "Split Chamber", role: "Multishot", effect: "+90% Multishot", owned: null },
        ]);
        expect(guide.principles[0]).toMatch(/^Sample Rifle has 30% critical chance/);
        expect(guide.sources.every((source) => source.url.startsWith("https://wiki.warframe.com/w/"))).toBe(true);
    });
});
