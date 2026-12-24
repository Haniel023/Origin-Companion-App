import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { sampleProfileJson } from "../test/fixtures/profile.js";
import { fixtureDataset, WFCD_FIXTURE } from "../test/fixtures/wfcd.js";
import { createTestDependencies } from "../test/test-dependencies.js";

/** The shared WFCD fixture plus a few recipes and mods; values are illustrative. */
function craftingDataset() {
    const extra = {
        Secondary: [
            {
                uniqueName: "/Lotus/Weapons/Tenno/Pistols/Sample/DualSample",
                name: "Dual Sample",
                category: "Secondary",
                type: "Dual Pistols",
                masterable: true,
                tradable: false,
                criticalChance: 0.28,
                procChance: 0.08,
                buildPrice: 25000,
                buildTime: 43200,
                components: [
                    { uniqueName: "/Lotus/Weapons/Tenno/Pistols/Sample/Sample", itemCount: 2 },
                    { uniqueName: "/Lotus/Types/Items/MiscItems/OrokinCell", itemCount: 1 },
                ],
            },
            {
                uniqueName: "/Lotus/Weapons/Tenno/Pistols/Sample/Sample",
                name: "Sample Pistol",
                category: "Secondary",
                type: "Pistol",
                masterable: true,
                tradable: false,
                buildPrice: 15000,
                buildTime: 86400,
                components: [
                    { uniqueName: "/Lotus/Types/Recipes/Weapons/SampleBlueprint", itemCount: 1 },
                    { uniqueName: "/Lotus/Types/Items/MiscItems/Ferrite", itemCount: 500 },
                ],
            },
        ],
        Resources: [
            { uniqueName: "/Lotus/Types/Items/MiscItems/Ferrite", name: "Ferrite", category: "Resources", tradable: false, masterable: false, drops: [{ location: "Mercury", chance: 50 }] },
            { uniqueName: "/Lotus/Types/Items/MiscItems/OrokinCell", name: "Orokin Cell", category: "Resources", tradable: false, masterable: false },
        ],
        Mods: [
            ...(WFCD_FIXTURE.Mods ?? []),
            {
                uniqueName: "/Lotus/Upgrades/Mods/Pistol/WeaponDamageAmountMod",
                name: "Hornet Strike",
                category: "Mods",
                compatName: "Pistol",
                fusionLimit: 10,
                levelStats: [{ stats: ["+20% Damage"] }, { stats: ["+220% Damage"] }],
                tradable: true,
                masterable: false,
            },
            {
                uniqueName: "/Lotus/Upgrades/Mods/Pistol/Beginner/WeaponDamageAmountMod",
                name: "Hornet Strike",
                category: "Mods",
                compatName: "Pistol",
                fusionLimit: 3,
                levelStats: [{ stats: ["+40% Damage"] }],
                tradable: false,
                masterable: false,
            },
        ],
    };
    const base = fixtureDataset();
    return fixtureDataset({
        files: [
            ...base.files.filter((file) => file.file !== "Mods"),
            ...Object.entries(extra).map(([file, items]) => ({ file: file as "Secondary", items })),
        ],
    });
}

async function setup({ gameData = true } = {}) {
    const deps = createTestDependencies({ gameDataSource: { fetchDataset: async () => craftingDataset() } });
    if (gameData) {
        await deps.gameDataService.refresh();
        await deps.gameDataService.waitForRefresh();
    }
    return { app: createApp(deps), deps };
}

const DUAL = "/Lotus/Weapons/Tenno/Pistols/Sample/DualSample";
const FERRITE = "/Lotus/Types/Items/MiscItems/Ferrite";

beforeEach(async () => {
    await db.inventoryItem.deleteMany();
    await db.craftTarget.deleteMany();
    await db.gameReference.deleteMany();
    await db.gameItem.deleteMany();
    await db.profileSnapshot.deleteMany();
    await db.playerProfile.deleteMany();
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("inventory", () => {
    it("records quantities you enter and never infers ownership from the profile", async () => {
        const { app, deps } = await setup();
        await deps.accountService.importDocument(sampleProfileJson({ masteryRank: 8 }));

        let view = (await request(app).get("/api/inventory").expect(200)).body.data;
        expect(view.entries).toEqual([]);
        expect(view.masteredItems).toBeGreaterThan(0);
        expect(view.gameDataAvailable).toBe(true);

        const stored = (await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 1200 }).expect(200)).body.data;
        expect(stored).toMatchObject({ uniqueName: FERRITE, name: "Ferrite", category: "Resources", quantity: 1200 });
        view = (await request(app).get("/api/inventory")).body.data;
        expect(view.entries).toHaveLength(1);

        expect((await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 0 }).expect(200)).body.data).toBeNull();
        expect((await request(app).get("/api/inventory")).body.data.entries).toEqual([]);
    });

    it("validates updates", async () => {
        const { app } = await setup();
        await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: -1 }).expect(400);
        await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 1.5 }).expect(400);
        await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 1, extra: true }).expect(400);
        await request(app).put("/api/inventory/items").send({ uniqueName: "/Not/In/Data", quantity: 1 }).expect(404);
    });

    it("needs game data first", async () => {
        const { app } = await setup({ gameData: false });
        expect((await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 1 }).expect(400)).body.message).toMatch(/game data/);
        expect((await request(app).get("/api/inventory").expect(200)).body.data).toMatchObject({ gameDataAvailable: false, masteredItems: null });
    });
});

describe("crafting plan", () => {
    it("expands targets, totals credits and compares ingredients with the inventory", async () => {
        const { app } = await setup();
        await request(app).put("/api/inventory/items").send({ uniqueName: FERRITE, quantity: 600 }).expect(200);

        const plan = (await request(app).put("/api/inventory/crafting").send({ uniqueName: DUAL, count: 1 }).expect(200)).body.data;
        expect(plan.targets).toHaveLength(1);
        expect(plan.targets[0]).toMatchObject({ name: "Dual Sample", count: 1, tree: { credits: 55000, buildSeconds: 129600 } });
        expect(plan.credits).toBe(55000);
        expect(plan.longestBuildSeconds).toBe(129600);
        expect(plan.requirements.map((entry: { name: string; needed: number; have: number | null; missing: number }) => [entry.name, entry.needed, entry.have, entry.missing])).toEqual([
            ["Ferrite", 1000, 600, 400],
            ["Orokin Cell", 1, null, 1],
            ["Sample Blueprint", 2, null, 2],
        ]);
        expect(plan.requirements[0].sources).toEqual([{ location: "Mercury", chance: 50 }]);
        expect(plan.notes[0]).toMatch(/not what its parts/);

        const doubled = (await request(app).put("/api/inventory/crafting").send({ uniqueName: DUAL, count: 2 }).expect(200)).body.data;
        expect(doubled.credits).toBe(110000);

        const removed = (await request(app).put("/api/inventory/crafting").send({ uniqueName: DUAL, count: 0 }).expect(200)).body.data;
        expect(removed).toMatchObject({ targets: [], requirements: [], credits: 0 });
    });

    it("rejects unknown items and bad counts", async () => {
        const { app } = await setup();
        await request(app).put("/api/inventory/crafting").send({ uniqueName: "/Nope", count: 1 }).expect(404);
        await request(app).put("/api/inventory/crafting").send({ uniqueName: DUAL, count: 100 }).expect(400);
    });
});

describe("build basics", () => {
    it("builds a guide from the item type, its stats and the game data mods", async () => {
        const { app } = await setup();
        await request(app).put("/api/inventory/items").send({ uniqueName: "/Lotus/Upgrades/Mods/Pistol/Beginner/WeaponDamageAmountMod", quantity: 1 }).expect(200);

        const guide = (await request(app).get(`/api/inventory/build-guide?id=${encodeURIComponent(DUAL)}`).expect(200)).body.data;
        expect(guide).toMatchObject({ itemName: "Dual Sample", kind: "pistol", kindLabel: "Secondary" });
        expect(guide.principles[0]).toBe("Dual Sample has 28% critical chance and 8% status chance: lean on critical chance and critical damage.");
        // Only mods present in the game data are listed; the standard variant is chosen, and any recorded variant counts as owned.
        expect(guide.mods).toEqual([
            { uniqueName: "/Lotus/Upgrades/Mods/Pistol/WeaponDamageAmountMod", name: "Hornet Strike", role: "Base damage", effect: "+220% Damage", owned: true },
        ]);

        expect((await request(app).get(`/api/inventory/build-guide?id=${encodeURIComponent(FERRITE)}`).expect(200)).body.data).toBeNull();
        await request(app).get("/api/inventory/build-guide").expect(400);
    });
});
