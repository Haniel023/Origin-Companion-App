import type { NormalizedProfile, ProgressionSources } from "@origin-companion/shared";
import { describe, expect, it } from "vitest";

import { normalizeProfile } from "../profile/normalize-profile.js";
import { parseSolNodes, parseSyndicateNames } from "../game-data/reference.js";
import { rawProfileSchema } from "../../integrations/warframe-profile/profile-document.js";
import { buildSampleProfile } from "../../test/fixtures/profile.js";
import {
    buildMasteryView,
    itemMaxRank,
    masteryClass,
    masteryRankProgress,
    masteryRankThreshold,
    rankFromAffinity,
    toMasteryItem,
    type MasterableItem,
} from "./mastery.js";
import { buildQuestLog } from "./quests.js";
import { buildStarChartView, junctionLabel, type NodeRow } from "./star-chart.js";

const SOURCES: ProgressionSources = {
    profileConnected: true,
    profileConfirmedAt: "2026-12-19T00:00:00.000Z",
    gameDataAvailable: true,
    gameDataFetchedAt: "2026-12-19T00:00:00.000Z",
};

const sampleProfile = (): NormalizedProfile => normalizeProfile(rawProfileSchema.parse(buildSampleProfile()));

const item = (overrides: Partial<MasterableItem>): MasterableItem => ({
    uniqueName: "/Lotus/Sample",
    name: "Sample",
    category: "Primary",
    type: "Rifle",
    detail: null,
    isPrime: false,
    vaulted: null,
    masteryReq: 0,
    maxLevelCap: null,
    excludeFromCodex: false,
    ...overrides,
});

describe("mastery rules", () => {
    it("classifies 100- and 200-point items", () => {
        expect(masteryClass("Primary", "Rifle")).toEqual({ pointsPerRank: 100, affinityBase: 500 });
        expect(masteryClass("Warframes", "Warframe")).toEqual({ pointsPerRank: 200, affinityBase: 1_000 });
        expect(masteryClass("Pets", "Pets").pointsPerRank).toBe(200);
        expect(masteryClass("Misc", "K-Drive Component").pointsPerRank).toBe(200);
        expect(masteryClass("Misc", "Kitgun Component").pointsPerRank).toBe(100);
    });

    it("derives ranks from affinity exactly at the thresholds", () => {
        expect(rankFromAffinity(0, 500)).toBe(0);
        expect(rankFromAffinity(499, 500)).toBe(0);
        expect(rankFromAffinity(500, 500)).toBe(1);
        expect(rankFromAffinity(449_999, 500)).toBe(29);
        expect(rankFromAffinity(450_000, 500)).toBe(30);
        expect(rankFromAffinity(900_000, 1_000)).toBe(30);
        expect(rankFromAffinity(Number.NaN, 500)).toBe(0);
    });

    it("uses item caps, with Necramechs at 40", () => {
        expect(itemMaxRank({ maxLevelCap: null, type: "Rifle" })).toBe(30);
        expect(itemMaxRank({ maxLevelCap: 40, type: "Rifle" })).toBe(40);
        expect(itemMaxRank({ maxLevelCap: null, type: "Necramech" })).toBe(40);
    });

    it("computes Mastery Rank thresholds including Legendary ranks", () => {
        expect(masteryRankThreshold(1)).toBe(2_500);
        expect(masteryRankThreshold(30)).toBe(2_250_000);
        expect(masteryRankThreshold(31)).toBe(2_397_500);
        expect(masteryRankProgress(30)).toEqual({
            current: 30,
            currentLabel: "MR 30",
            nextLabel: "Legendary 1",
            currentThreshold: 2_250_000,
            nextThreshold: 2_397_500,
        });
        expect(masteryRankProgress(null)).toBeNull();
    });
});

describe("mastery items", () => {
    it("marks items mastered, in progress or not recorded from affinity", () => {
        expect(toMasteryItem(item({}), 450_000, null)).toMatchObject({ status: "mastered", rank: 30, points: 3_000, evidence: "confirmed" });
        expect(toMasteryItem(item({}), 2_000, null)).toMatchObject({ status: "in-progress", rank: 2, points: 200 });
        expect(toMasteryItem(item({}), null, null)).toMatchObject({ status: "not-recorded", rank: null, points: 0, evidence: "unknown" });
    });

    it("never claims ranks above 30 from affinity alone", () => {
        const kuva = toMasteryItem(item({ maxLevelCap: 40 }), 5_000_000, null);
        expect(kuva).toMatchObject({ status: "in-progress", rank: 30, rankVerifiedUpTo: 30, maxRank: 40, points: 3_000, maxPoints: 4_000 });
    });

    it("lets manual corrections win over evidence", () => {
        expect(toMasteryItem(item({ maxLevelCap: 40 }), 5_000_000, "mastered")).toMatchObject({
            status: "mastered",
            evidence: "manual",
            points: 4_000,
        });
        expect(toMasteryItem(item({}), 450_000, "not-mastered")).toMatchObject({ status: "in-progress", points: 2_900 });
        expect(toMasteryItem(item({}), null, "not-mastered")).toMatchObject({ status: "not-recorded", points: 0 });
    });

    it("summarizes the profile against the masterable list", () => {
        const masterable = [
            item({ uniqueName: "/Lotus/Powersuits/Excalibur/Excalibur", name: "Excalibur", category: "Warframes", type: "Warframe" }),
            item({ uniqueName: "/Lotus/Weapons/Tenno/Rifle/StartingRifle", name: "Mk1-Braton" }),
            item({ uniqueName: "/Lotus/Weapons/Never", name: "Unlevelled" }),
            item({ uniqueName: "/Lotus/Hidden", name: "Hidden", excludeFromCodex: true }),
        ];

        const view = buildMasteryView({ sources: SOURCES, masterable, profile: sampleProfile(), manual: new Map() });

        expect(view.totals).toEqual({ items: 3, mastered: 2, inProgress: 0, notRecorded: 1 });
        expect(view.points).toEqual({ equipment: 9_000, equipmentMax: 12_000, intrinsics: 15_000, junctions: 1_000 });
        expect(view.rank?.current).toBe(12);
        // Mesa Prime, Gremlin, Kubrow and Archwing have XP but are not in this masterable list.
        expect(view.untrackedXpItems).toBe(4);
        expect(view.categories.find((entry) => entry.category === "Primary")).toEqual({
            category: "Primary",
            total: 2,
            mastered: 1,
            inProgress: 0,
        });
    });

    it("works without a profile", () => {
        const view = buildMasteryView({
            sources: { ...SOURCES, profileConnected: false },
            masterable: [item({})],
            profile: null,
            manual: new Map([["/Lotus/Sample", "mastered"]]),
        });
        expect(view.totals.mastered).toBe(1);
        expect(view.points.intrinsics).toBeNull();
        expect(view.rank).toBeNull();
    });
});

describe("reference tables", () => {
    it("splits node names from regions and skips placeholders and malformed entries", () => {
        const nodes = parseSolNodes({
            SolNode203: { value: "Abaddon (Europa)", enemy: "Corpus", type: "Capture" },
            CrewBattleNode1: { value: "Sample (Earth Proxima)", enemy: "Grineer", type: "Skirmish" },
            SolNode0: { value: "SolNode0" },
            Hub: { value: "Relay" },
            Broken: 7,
        });

        expect(nodes.get("SolNode203")).toEqual({ name: "Abaddon", region: "Europa", missionType: "Capture", faction: "Corpus" });
        expect(nodes.get("CrewBattleNode1")?.region).toBe("Earth Proxima");
        expect(nodes.get("Hub")).toEqual({ name: "Relay", region: null, missionType: null, faction: null });
        expect(nodes.has("SolNode0")).toBe(false);
        expect(nodes.has("Broken")).toBe(false);
        expect(parseSolNodes([1, 2]).size).toBe(0);
    });

    it("reads syndicate names", () => {
        expect([...parseSyndicateNames({ CetusSyndicate: { name: "Ostrons" }, Bad: { name: 3 } })]).toEqual([["CetusSyndicate", "Ostrons"]]);
    });
});

describe("Star Chart", () => {
    const node = (uniqueName: string, name: string, systemName: string, systemIndex: number): NodeRow => ({
        uniqueName,
        name,
        masteryReq: 0,
        data: JSON.stringify({ systemName, systemIndex, minEnemyLevel: 1, maxEnemyLevel: 3 }),
    });

    const nodes = [
        node("SolNode27", "E Prime", "Earth", 3),
        node("SolNode63", "Mantle", "Earth", 3),
        node("SolNode85", "Gaia", "Earth", 3),
        node("SolNode1", "Galatea", "Neptune", 7),
        node("SolNode94", "Apollodorus", "Mercury", 0),
    ];
    const solNodes = parseSolNodes({
        SolNode27: { value: "E Prime (Earth)", enemy: "Grineer", type: "Exterminate" },
        ClanNode2: { value: "Sample Sector (Earth)", enemy: "Infested", type: "Dark Sector Defense" },
        OddNode: { value: "Odd Place" },
    });

    const profileWith = (entries: NormalizedProfile["missions"]["entries"]): NormalizedProfile => {
        const profile = sampleProfile();
        return { ...profile, missions: { ...profile.missions, entries } };
    };

    it("groups nodes by region in system order and separates Steel Path records", () => {
        const view = buildStarChartView({
            sources: SOURCES,
            nodes,
            solNodes,
            profile: sampleProfile(),
            manualNormal: new Map(),
            manualSteelPath: new Map(),
        });

        expect(view.regions.map((region) => region.name)).toEqual(["Mercury", "Earth", "Neptune"]);
        const earth = view.regions[1]!;
        expect(earth.normal).toEqual({ complete: 2, total: 3 });
        expect(earth.steelPath).toEqual({ complete: 1, total: 3 });
        expect(earth.nodes.find((entry) => entry.tag === "SolNode27")).toMatchObject({
            missionType: "Exterminate",
            faction: "Grineer",
            enemyLevel: "1–3",
            normal: { status: "complete", completes: 3, evidence: "confirmed" },
            steelPath: { status: "complete", completes: 2 },
        });
        // Recorded with zero completions is not a completion.
        expect(earth.nodes.find((entry) => entry.tag === "SolNode85")?.normal).toEqual({
            status: "not-recorded",
            completes: 0,
            evidence: "unknown",
            manual: null,
        });
        expect(view.totals).toEqual({ nodes: 5, normal: 2, steelPath: 1 });
        expect(view.junctions.normal).toEqual([{ tag: "EarthToVenusJunction", label: "Earth → Venus" }]);
        expect(view.junctions.knownTotal).toBe(13);
    });

    it("applies manual corrections per mode", () => {
        const view = buildStarChartView({
            sources: SOURCES,
            nodes,
            solNodes,
            profile: sampleProfile(),
            manualNormal: new Map([
                ["SolNode1", "complete"],
                ["SolNode27", "incomplete"],
            ]),
            manualSteelPath: new Map([["SolNode94", "complete"]]),
        });
        const find = (tag: string) => view.regions.flatMap((region) => region.nodes).find((entry) => entry.tag === tag)!;

        expect(find("SolNode1").normal).toMatchObject({ status: "complete", evidence: "manual" });
        expect(find("SolNode27").normal).toMatchObject({ status: "not-recorded", evidence: "manual", completes: 3 });
        expect(find("SolNode94").steelPath).toMatchObject({ status: "complete", evidence: "manual" });
        expect(find("SolNode94").normal.status).toBe("not-recorded");
    });

    it("groups records outside the regions and counts unknown tags and tiers", () => {
        const view = buildStarChartView({
            sources: SOURCES,
            nodes,
            solNodes,
            profile: profileWith([
                { tag: "ClanNode2", tier: null, completes: 2 },
                { tag: "CrewBattleNode9", tier: null, completes: 1 },
                { tag: "OddNode", tier: null, completes: 1 },
                { tag: "MysteryTag", tier: null, completes: 4 },
                { tag: "SolNode27", tier: 2, completes: 1 },
                { tag: "MarsToCeresJunction", tier: 1, completes: 1 },
            ]),
            manualNormal: new Map(),
            manualSteelPath: new Map(),
        });

        expect(view.otherMissions).toEqual([
            { label: "Dark Sectors", completed: 1 },
            { label: "Other locations", completed: 1 },
            { label: "Railjack", completed: 1 },
        ]);
        expect(view.unmappedTags).toBe(1);
        expect(view.unexpectedTiers).toEqual([2]);
        expect(view.junctions.steelPath).toEqual([{ tag: "MarsToCeresJunction", label: "Mars → Ceres" }]);
    });

    it("works without a profile and labels unusual junction tags", () => {
        const view = buildStarChartView({
            sources: { ...SOURCES, profileConnected: false },
            nodes,
            solNodes: new Map(),
            profile: null,
            manualNormal: new Map(),
            manualSteelPath: new Map(),
        });
        expect(view.totals).toEqual({ nodes: 5, normal: 0, steelPath: 0 });
        expect(view.regions[0]!.nodes[0]!.missionType).toBeNull();
        expect(junctionLabel("WeirdJunction")).toBe("Weird junction");
    });
});

describe("quest log", () => {
    it("lists visible quests with manual statuses", () => {
        const log = buildQuestLog(
            SOURCES,
            [
                { uniqueName: "/Q/B", name: "B Quest", description: "Spoilers", excludeFromCodex: false },
                { uniqueName: "/Q/A", name: "A Quest", description: null, excludeFromCodex: false },
                { uniqueName: "/Q/X", name: "Hidden", description: null, excludeFromCodex: true },
            ],
            new Map([["/Q/B", { status: "complete" as const, updatedAt: "2026-12-19T00:00:00.000Z" }]])
        );

        expect(log.quests.map((quest) => [quest.name, quest.status])).toEqual([
            ["A Quest", null],
            ["B Quest", "complete"],
        ]);
        expect(log.totals).toEqual({ quests: 2, complete: 1, inProgress: 0, untracked: 1 });
    });
});
