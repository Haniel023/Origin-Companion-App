import { describe, expect, it } from "vitest";

import { WORLD_NOW, worldStateDocument } from "../../test/fixtures/world-state.js";
import type { SolNodeInfo } from "../game-data/reference.js";
import {
    accessFor,
    buildHighlights,
    CYCLES,
    factionName,
    nodeName,
    normalizeWorldState,
    projectCycle,
    type NormalizeContext,
    type ObjectiveFacts,
} from "./world-state-engine.js";

const NOW = WORLD_NOW.getTime();
const SOL_NODES = new Map<string, SolNodeInfo>([
    ["TauNode124", { name: "Sample Tau Node", region: "Tau", missionType: "Survival", faction: "Grineer" }],
    ["SolNode27", { name: "E Prime", region: "Earth", missionType: "Exterminate", faction: "Grineer" }],
]);

const fact = (status: "completed" | "actionable" | "blocked", state: "met" | "unmet" | "unknown", masked = false) => ({ status, state, masked });

const VETERAN: ObjectiveFacts = new Map([
    ["quest-war-within", fact("completed", "met")],
    ["quest-new-war", fact("completed", "met")],
    ["star-chart-complete", fact("completed", "met")],
    ["quest-duviri-paradox", fact("completed", "met")],
    ["quest-rising-tide", fact("actionable", "unmet")],
    ["quest-heart-of-deimos", fact("completed", "met")],
    ["quest-angels-zariman", fact("actionable", "unknown")],
]);

const context = (overrides: Partial<NormalizeContext> = {}): NormalizeContext => ({
    now: NOW,
    facts: VETERAN,
    solNodes: SOL_NODES,
    archonHuntHidden: false,
    ...overrides,
});

describe("world state normalization", () => {
    it("keeps live fissures sorted by tier and drops ended or malformed ones", () => {
        const data = normalizeWorldState(worldStateDocument(), context());

        expect(data.fissures.map((fissure) => fissure.id)).toEqual(["f1", "f5", "f4", "f2"]);
        expect(data.fissures.find((fissure) => fissure.id === "f2")).toMatchObject({ steelPath: true, voidStorm: false, tier: "Axi" });
        expect(data.fissures.find((fissure) => fissure.id === "f4")).toMatchObject({ voidStorm: true });
        expect(data.sourceTimestamp).toBe("2026-12-24T11:55:00.000Z");
    });

    it("reads sorties, Archon Hunts, Nightwave, Baro and Steel Path Honors", () => {
        const data = normalizeWorldState(worldStateDocument(), context());

        expect(data.sortie).toMatchObject({ boss: "Tyl Regor", faction: "Grineer", access: { state: "met" } });
        // Node tags the source could not name come from the game data reference.
        expect(data.sortie?.missions.map((mission) => mission.node)).toEqual(["Stephano (Uranus)", "Elion (Mercury)", "E Prime (Earth)"]);
        expect(data.sortie?.missions[1]?.modifierDescription).toBeNull();
        expect(data.archonHunt).toMatchObject({ hidden: false, boss: "Archon Amar" });
        expect(data.archonHunt?.missions).toHaveLength(3);
        expect(data.nightwave?.challenges.map((challenge) => [challenge.title, challenge.kind])).toEqual([
            ["Meltdown", "daily"],
            ["Kill Shot", "elite"],
            ["Mission Complete XX", "weekly"],
        ]);
        expect(data.voidTrader).toMatchObject({ active: false, location: "Kronia Relay (Saturn)", inventory: [] });
        expect(data.steelPath).toMatchObject({
            current: { name: "Rifle Riven Mod", cost: 75 },
            upcoming: [
                { name: "Shotgun Riven Mod", cost: 75 },
                { name: "Umbra Forma Blueprint", cost: 150 },
                { name: "50,000 Kuva", cost: 55 },
            ],
        });
        expect(data.circuit).toMatchObject({ normal: ["Saryn", "Vauban", "Nova"], steelPath: ["Dera", "Cestra", "Okina"] });
    });

    it("lists alerts with rewards, open invasions and what the source no longer provides", () => {
        const data = normalizeWorldState(worldStateDocument(), context());

        expect(data.alerts).toEqual([
            {
                id: "a1",
                title: "Gift From The Lotus",
                node: "Sample Tau Node (Tau)",
                missionType: "Survival",
                faction: "Grineer",
                rewards: ["Forma Umbra", "10,000 credits"],
                expiry: "2026-12-26T12:00:00.000Z",
            },
        ]);
        expect(data.invasions).toEqual([
            {
                id: "i1",
                node: "Naamah (Europa)",
                description: "Grineer Offensive",
                attackerRewards: ["Forma Blueprint"],
                defenderRewards: ["3× Fieldron"],
                completion: 42.3,
            },
        ]);
        expect(data.unavailable).toEqual(["Zariman cycle", "Arbitration"]);
    });

    it("hides the Archon Hunt when the spoiler setting hides it", () => {
        const data = normalizeWorldState(worldStateDocument(), context({ archonHuntHidden: true }));
        expect(data.archonHunt).toMatchObject({ hidden: true, boss: null, missions: [] });
        expect(buildHighlights(data, NOW).some((highlight) => highlight.id === "archon-hunt")).toBe(false);
    });

    it("survives a document with missing or changed sections", () => {
        const data = normalizeWorldState({ timestamp: "not a date", fissures: "nope", sortie: { boss: 5 } }, context());
        expect(data).toMatchObject({ sourceTimestamp: null, fissures: [], sortie: null, cycles: [] });
        expect(data.unavailable).toEqual(expect.arrayContaining(["Void Fissures", "Sortie", "Nightwave", "Plains of Eidolon cycle", "The Circuit", "Arbitration"]));
        expect(normalizeWorldState(null, context()).fissures).toEqual([]);
    });
});

describe("cycles", () => {
    it("keeps current states and carries ended ones forward by their lengths", () => {
        const data = normalizeWorldState(worldStateDocument(), context());
        const byId = new Map(data.cycles.map((cycle) => [cycle.id, cycle]));

        expect(byId.get("vallis")).toMatchObject({ state: "cold", projected: false });
        // Cetus day ended 10 minutes ago: night (50 min) began then.
        expect(byId.get("cetus")).toMatchObject({ state: "night", expiry: "2026-12-24T12:40:00.000Z", projected: true });
        expect(byId.get("cambion")).toMatchObject({ state: "vome", projected: true });
        // A day behind is too far to guess.
        expect(byId.has("zariman")).toBe(false);
        expect(byId.get("duviri")).toMatchObject({ state: "anger", projected: false, access: { state: "met" } });
        expect(byId.get("earth")?.access.state).toBe("untracked");
    });

    it("wraps through several states", () => {
        expect(projectCycle(CYCLES.duviri, "envy", "2026-12-24T07:00:00.000Z", NOW)).toEqual({
            state: "joy",
            expiry: "2026-12-24T13:00:00.000Z",
            projected: true,
        });
        expect(projectCycle(CYCLES.cetus, "dusk", "2026-12-24T11:00:00.000Z", NOW)).toBeNull();
    });
});

describe("access and highlights", () => {
    it("reads access from the roadmap, respecting hidden names", () => {
        expect(accessFor("archon-hunt", VETERAN)).toEqual({ state: "met", label: "Unlocked: The New War done", objectiveId: "quest-new-war" });
        expect(accessFor("void-storm", VETERAN)).toMatchObject({ state: "unmet", label: "Needs a Railjack (Rising Tide)" });
        expect(accessFor("zariman", VETERAN)).toMatchObject({ state: "unknown", label: "Needs Angels of the Zariman; not confirmed yet" });
        expect(accessFor("sortie", new Map([["quest-war-within", fact("blocked", "unknown", true)]])).label).toMatch(/hidden by your spoiler setting/);
        expect(accessFor("sortie", new Map()).state).toBe("unknown");
        expect(accessFor("cetus", VETERAN).state).toBe("untracked");
    });

    it("orders limited, weekly, daily and rotating activities", () => {
        const highlights = buildHighlights(normalizeWorldState(worldStateDocument(), context()), NOW);

        expect(highlights.map((highlight) => highlight.id)).toEqual([
            "alert:a1",
            "baro",
            "archon-hunt",
            "circuit",
            "steel-path-honors",
            "sortie",
            "nightwave",
            "fissures",
        ]);
        expect(highlights.find((highlight) => highlight.id === "baro")).toMatchObject({
            title: "Baro Ki'Teer arrives soon",
            timing: "starts",
            expiry: "2026-12-25T14:00:00.000Z",
        });
        // Steel Path is unlocked, so its fissures are the ones summarized.
        expect(highlights.at(-1)).toMatchObject({ title: "Steel Path fissures: 1 open", detail: "Axi 1" });
    });

    it("leaves out activities you have not unlocked", () => {
        const newcomer: ObjectiveFacts = new Map([
            ["quest-war-within", fact("blocked", "unmet")],
            ["quest-new-war", fact("blocked", "unmet")],
            ["star-chart-complete", fact("actionable", "unmet")],
            ["quest-duviri-paradox", fact("blocked", "unmet")],
        ]);
        const highlights = buildHighlights(normalizeWorldState(worldStateDocument(), context({ facts: newcomer })), NOW);

        expect(highlights.map((highlight) => highlight.id)).toEqual(["alert:a1", "baro", "nightwave", "fissures"]);
        expect(highlights.at(-1)).toMatchObject({ title: "Void Fissures: 2 open", detail: "Lith 1 · Meso 1" });
    });

    it("makes internal faction keys readable", () => {
        expect(factionName("FC_TAU_SENTIENT")).toBe("Tau Sentient");
        expect(factionName("Grineer")).toBe("Grineer");
        expect(factionName("  ")).toBeNull();
    });

    it("names node tags only when the reference knows them", () => {
        expect(nodeName("TauNode999", SOL_NODES)).toBe("TauNode999");
        expect(nodeName("Hepit (Void)", SOL_NODES)).toBe("Hepit (Void)");
    });
});
