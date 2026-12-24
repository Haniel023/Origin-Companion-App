import { WorldStateUpstreamError, type WorldStateSource } from "../../integrations/warframestat/world-state-source.js";

/** Fixed clock for world state tests. */
export const WORLD_NOW = new Date("2026-12-24T12:00:00.000Z");

const at = (minutes: number) => new Date(WORLD_NOW.getTime() + minutes * 60_000).toISOString();

const reward = (items: Array<[number, string]>, credits = 0) => ({
    items: [],
    countedItems: items.map(([count, type]) => ({ count, type, uniqueName: `/Lotus/${type}` })),
    credits,
});

/**
 * Synthetic document shaped like WarframeStat.us `/pc` (2026-12-24). Names are real game content;
 * ids, times and the selection are invented.
 */
export function worldStateDocument(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        timestamp: at(-5),
        news: [{ message: "Ignored" }],
        fissures: [
            { id: "f1", node: "Hepit (Void)", missionType: "Capture", enemy: "Orokin", tier: "Lith", tierNum: 1, expiry: at(40), isHard: false, isStorm: false },
            { id: "f2", node: "Ukko (Void)", missionType: "Capture", enemy: "Orokin", tier: "Axi", tierNum: 4, expiry: at(20), isHard: true, isStorm: false },
            { id: "f3", node: "Mot (Void)", missionType: "Survival", enemy: "Orokin", tier: "Lith", tierNum: 1, expiry: at(-1), isHard: false, isStorm: false },
            { id: "f4", node: "Korm's Belt (Earth Proxima)", missionType: "Skirmish", enemy: "Grineer", tier: "Neo", tierNum: 3, expiry: at(60), isHard: false, isStorm: true },
            { id: "f5", node: "Sharpless (Phobos)", missionType: "Mobile Defense", enemy: "Corpus", tier: "Meso", tierNum: 2, expiry: at(30), isHard: false, isStorm: false },
            { broken: true },
        ],
        sortie: {
            boss: "Tyl Regor",
            faction: "Grineer",
            expiry: at(300),
            variants: [
                { node: "Stephano (Uranus)", missionType: "Defense", modifier: "Environmental Hazard: Radiation Pockets", modifierDescription: "Radiation clouds." },
                { node: "Elion (Mercury)", missionType: "Rescue", modifier: "Augmented Enemy Armor" },
                { node: "SolNode27", missionType: "Spy", modifier: "Enemy Elemental Enhancement: Cold" },
            ],
        },
        archonHunt: {
            boss: "Archon Amar",
            expiry: at(3 * 24 * 60),
            missions: [
                { node: "Augustus (Mars)", type: "Mobile Defense" },
                { node: "Tharsis (Mars)", type: "Defense" },
                { node: "War (Mars)", type: "Assassination" },
            ],
        },
        nightwave: {
            season: 18,
            expiry: at(60 * 24 * 70),
            activeChallenges: [
                { id: "c1", title: "Meltdown", desc: "Kill 150 Enemies with Corrosive Damage", reputation: 1000, isDaily: true, isElite: false, expiry: at(12 * 60) },
                { id: "c2", title: "Kill Shot", desc: "Kill 100 Enemies with Headshots", reputation: 7000, isDaily: false, isElite: true, expiry: at(4 * 24 * 60) },
                { id: "c3", title: "Mission Complete XX", desc: "Complete 20 missions", reputation: 4500, isDaily: false, isElite: false, expiry: at(4 * 24 * 60) },
                { id: "c4", title: "Expired", desc: "Done", reputation: 1000, isDaily: true, expiry: at(-10) },
            ],
        },
        voidTrader: {
            character: "Baro Ki'Teer",
            location: "Kronia Relay (Saturn)",
            activation: at(26 * 60),
            expiry: at(74 * 60),
            inventory: [],
        },
        steelPath: {
            currentReward: { name: "Rifle Riven Mod", cost: 75 },
            expiry: at(3 * 24 * 60),
            rotation: [
                { name: "Umbra Forma Blueprint", cost: 150 },
                { name: "50,000 Kuva", cost: 55 },
                { name: "Rifle Riven Mod", cost: 75 },
                { name: "Shotgun Riven Mod", cost: 75 },
            ],
        },
        cetusCycle: { state: "day", expiry: at(-10), isDay: true },
        vallisCycle: { state: "cold", expiry: at(5) },
        cambionCycle: { state: "fass", expiry: at(-10) },
        zarimanCycle: { state: "corpus", expiry: at(-24 * 60) },
        earthCycle: { state: "night", expiry: at(100) },
        duviriCycle: {
            state: "anger",
            expiry: at(30),
            choices: [
                { category: "normal", categoryKey: "EXC_NORMAL", choices: ["Saryn", "Vauban", "Nova"] },
                { category: "hard", categoryKey: "EXC_HARD", choices: ["Dera", "Cestra", "Okina"] },
            ],
        },
        alerts: [
            {
                id: "a1",
                expiry: at(2 * 24 * 60),
                mission: { description: "Gift From The Lotus", node: "TauNode124", type: "Survival", faction: "Grineer", reward: reward([[1, "Forma Umbra"]], 10_000) },
            },
            { id: "a2", expiry: at(-5), mission: { description: "Gone", node: "Olympus (Mars)", type: "Disruption", reward: reward([[1, "Forma"]]) } },
        ],
        events: [],
        invasions: [
            {
                id: "i1",
                node: "Naamah (Europa)",
                desc: "Grineer Offensive",
                completed: false,
                completion: 42.345,
                attacker: { reward: reward([[1, "Forma Blueprint"]]) },
                defender: { reward: reward([[3, "Fieldron"]]) },
            },
            { id: "i2", node: "Minthe (Pluto)", desc: "Done", completed: true, completion: 100, attacker: {}, defender: {} },
        ],
        arbitration: { node: "SolNode000", expiry: "+275760-09-13T00:00:00.000Z", expired: true },
        ...overrides,
    };
}

export interface FakeWorldStateSource {
    source: WorldStateSource;
    calls: () => number;
    /** The next requests fail with this error until `succeed()` is called. */
    fail(error: WorldStateUpstreamError): void;
    succeed(document?: Record<string, unknown>): void;
}

export function fakeWorldStateSource(document: Record<string, unknown> = worldStateDocument()): FakeWorldStateSource {
    let calls = 0;
    let failure: WorldStateUpstreamError | null = null;
    let current = document;
    return {
        source: {
            async fetchWorldState() {
                calls += 1;
                if (failure) throw failure;
                return current;
            },
        },
        calls: () => calls,
        fail: (error) => {
            failure = error;
        },
        succeed: (next) => {
            failure = null;
            if (next) current = next;
        },
    };
}

export { WorldStateUpstreamError };
