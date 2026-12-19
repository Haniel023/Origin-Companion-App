import type { WfcdDataset, WfcdFile } from "../../integrations/wfcd/wfcd-items-source.js";

/**
 * A tiny WFCD-shaped dataset (public game metadata, trimmed and simplified).
 * Values are illustrative; tests must not treat them as current game data.
 */
export const WFCD_FIXTURE: Partial<Record<WfcdFile, unknown[]>> = {
    Warframes: [
        {
            uniqueName: "/Lotus/Powersuits/Excalibur/Excalibur",
            name: "Excalibur",
            description: "A balanced warrior.",
            category: "Warframes",
            type: "Warframe",
            health: 300,
            shield: 300,
            armor: 225,
            power: 100,
            sprintSpeed: 1,
            masterable: true,
            masteryReq: 0,
            tradable: false,
            isPrime: false,
            abilities: [{ name: "Slash Dash", description: "Dash between enemies <DT_SLASH_COLOR>slashing</DT_SLASH_COLOR>." }],
            components: [
                { uniqueName: "/Lotus/Types/Recipes/WarframeRecipes/ExcaliburChassisComponent", itemCount: 1 },
            ],
            wikiaUrl: "https://wiki.warframe.com/w/Excalibur",
            releaseDate: "2012-10-25",
        },
        {
            uniqueName: "/Lotus/Powersuits/EntratiMech/ThanoTech",
            name: "Bonewidow",
            category: "Warframes",
            type: "Necramech",
            masterable: true,
            maxLevelCap: 40,
            tradable: false,
            isPrime: false,
        },
    ],
    Primary: [
        {
            uniqueName: "/Lotus/Weapons/Tenno/Rifle/StartingRifle",
            name: "Mk1-Braton",
            category: "Primary",
            type: "Rifle",
            totalDamage: 18,
            criticalChance: 0.08,
            criticalMultiplier: 1.6,
            procChance: 0.16,
            fireRate: 7.5,
            magazineSize: 60,
            reloadTime: 2,
            trigger: "Auto",
            disposition: 5,
            masterable: true,
            masteryReq: 0,
            tradable: false,
            isPrime: false,
            wikiaUrl: "javascript:alert(1)",
        },
        { uniqueName: "/Lotus/Weapons/Tenno/Rifle/BratonPrime", name: "Braton Prime", category: "Primary", type: "Rifle", masterable: true, isPrime: true, vaulted: true, tradable: false },
        { name: "No identifier", category: "Primary" },
    ],
    Mods: [
        {
            uniqueName: "/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod",
            name: "Serration",
            category: "Mods",
            type: "Primary Mod",
            polarity: "madurai",
            rarity: "Common",
            baseDrain: 4,
            fusionLimit: 10,
            compatName: "Rifle",
            levelStats: [{ stats: ["+15% Damage"] }, { stats: ["+165% Damage"] }],
            drops: [
                { location: "Mercury/Apollodorus (Survival), Rotation A", type: "Serration", chance: 4.5, rarity: "Uncommon" },
                { location: "Earth/E Prime (Exterminate)", type: "Serration", chance: 11.06, rarity: "Uncommon" },
            ],
            tradable: true,
            masterable: false,
            isPrime: false,
        },
    ],
    Relics: [
        {
            uniqueName: "/Lotus/Types/Game/Projections/T1VoidProjectionA1Bronze",
            name: "Lith A1 Intact",
            category: "Relics",
            type: "Relic",
            vaulted: true,
            tradable: true,
            masterable: false,
            rewards: [
                { chance: 25.33, rarity: "Common", item: { name: "Forma Blueprint", uniqueName: "/Lotus/Types/Recipes/Components/FormaBlueprint" } },
                { chance: 2, rarity: "Rare", item: { name: "Braton Prime Receiver", uniqueName: "/Lotus/Types/Recipes/Weapons/WeaponParts/BratonPrimeReceiver" } },
            ],
        },
    ],
    Node: [
        {
            uniqueName: "SolNode27",
            name: "E Prime",
            category: "Node",
            type: "Node",
            systemName: "Earth",
            minEnemyLevel: 1,
            maxEnemyLevel: 3,
            masterable: false,
            tradable: false,
        },
    ],
    Components: [
        {
            uniqueName: "/Lotus/Types/Recipes/WarframeRecipes/ExcaliburChassisComponent",
            name: "Chassis",
            category: "Components",
            masterable: false,
            tradable: false,
            parentUniqueNames: ["/Lotus/Powersuits/Excalibur/Excalibur"],
            drops: [{ location: "Venus/Fossa (Assassination)", type: "Excalibur Chassis", chance: 38.72, rarity: "Uncommon" }],
        },
    ],
    Misc: [
        { uniqueName: "/Lotus/Types/Misc/Hidden", name: "Hidden Thing", category: "Misc", excludeFromCodex: true, masterable: false, tradable: false },
        // Duplicate identifier: the Warframes entry must win.
        { uniqueName: "/Lotus/Powersuits/Excalibur/Excalibur", name: "Duplicate Excalibur", category: "Misc" },
    ],
};

/** worldstate-data reference tables, trimmed; names are illustrative. */
export const REFERENCE_FIXTURE: WfcdDataset["reference"] = {
    ref: "89abcdef0123456789abcdef0123456789abcdef",
    updatedAt: "2026-12-17T00:00:00Z",
    files: [
        {
            file: "solNodes",
            data: {
                SolNode27: { value: "E Prime (Earth)", enemy: "Grineer", type: "Exterminate" },
                SolNode1: { value: "Galatea (Neptune)", enemy: "Corpus", type: "Capture" },
                CrewBattleNode1: { value: "Sample Skirmish (Earth Proxima)", enemy: "Grineer", type: "Skirmish" },
                ClanNode2: { value: "Sample Sector (Earth)", enemy: "Infested", type: "Dark Sector Defense" },
                SolNode0: { value: "SolNode0" },
            },
        },
        {
            file: "syndicatesData",
            data: { CetusSyndicate: { name: "Ostrons" }, VentKidsSyndicate: { name: "Vent Kids" }, Broken: 5 },
        },
    ],
};

export function fixtureDataset(overrides: Partial<WfcdDataset> = {}): WfcdDataset {
    return {
        ref: "0123456789abcdef0123456789abcdef01234567",
        updatedAt: "2026-12-18T00:00:00Z",
        files: Object.entries(WFCD_FIXTURE).map(([file, items]) => ({ file: file as WfcdFile, items: items ?? [] })),
        reference: REFERENCE_FIXTURE,
        ...overrides,
    };
}
