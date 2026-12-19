import { describe, expect, it } from "vitest";

import type { RawProfile } from "../../integrations/warframe-profile/profile-document.js";
import { buildSampleProfile } from "../../test/fixtures/profile.js";
import { humanizeIdentifier, inferItemFamily, intrinsicSkill, syndicateName } from "./identifiers.js";
import { normalizeProfile } from "./normalize-profile.js";

const sample = () => buildSampleProfile() as unknown as RawProfile;

describe("normalizeProfile", () => {
    it("reads identity and stats", () => {
        const profile = normalizeProfile(sample());

        expect(profile.displayName).toBe("SampleTenno");
        expect(profile.masteryRank).toBe(12);
        expect(profile.stats).toEqual({
            missionsCompleted: 321,
            missionsFailed: null,
            missionsQuit: null,
            missionsInterrupted: null,
            timePlayedSec: 360_000.5,
            deaths: null,
        });
        expect(profile.warnings).toEqual([]);
    });

    it("summarizes mastery XP by inferred family, highest XP first", () => {
        const { masteryXp } = normalizeProfile(sample());

        expect(masteryXp.available).toBe(true);
        expect(masteryXp.itemCount).toBe(6);
        expect(masteryXp.totalXp).toBe(3_570_000);
        expect(masteryXp.families.map((f) => [f.family, f.count])).toEqual([
            ["warframe", 2],
            ["weapon", 2],
            ["companion", 1],
            ["archwing", 1],
        ]);
        expect(masteryXp.topItems[0]).toEqual({
            itemType: "/Lotus/Powersuits/Cowgirl/MesaPrime",
            name: "Mesa Prime",
            nameSource: "identifier",
            family: "warframe",
            xp: 1_600_000,
            maxRank: null,
        });
        expect(masteryXp.items).toHaveLength(6);
        expect(masteryXp.items.map((item) => item.xp)).toEqual([...masteryXp.items.map((item) => item.xp)].sort((a, b) => b - a));
    });

    it("keeps the highest XP for duplicate items and skips malformed entries with a warning", () => {
        const raw = sample();
        const result = raw.Results[0] as Record<string, unknown>;
        result["LoadOutInventory"] = {
            XPInfo: [
                { ItemType: "/Lotus/Weapons/A", XP: 10 },
                { ItemType: "/Lotus/Weapons/A", XP: 30 },
                { ItemType: "", XP: 5 },
                { XP: 5 },
                "nonsense",
            ],
        };

        const profile = normalizeProfile(raw);

        expect(profile.masteryXp.itemCount).toBe(1);
        expect(profile.masteryXp.totalXp).toBe(30);
        expect(profile.warnings).toEqual(["Skipped 3 mastery XP entries with an unexpected shape."]);
    });

    it("separates mission tiers, counts completed tags and junctions", () => {
        const { missions } = normalizeProfile(sample());

        expect(missions.available).toBe(true);
        expect(missions.tiers).toEqual([
            { tier: null, recordedTags: 4, completedTags: 3 },
            { tier: 1, recordedTags: 1, completedTags: 1 },
        ]);
        expect(missions.junctionsCompleted).toBe(1);
        expect(missions.entries).toEqual([
            { tag: "EarthToVenusJunction", tier: null, completes: 1 },
            { tag: "SolNode27", tier: null, completes: 3 },
            { tag: "SolNode63", tier: null, completes: 1 },
            { tag: "SolNode85", tier: null, completes: 0 },
            { tag: "SolNode27", tier: 1, completes: 2 },
        ]);
    });

    it("names known syndicates and keeps unknown tags readable but unverified", () => {
        const { syndicates } = normalizeProfile(sample());

        expect(syndicates.entries.map((s) => [s.name, s.nameVerified, s.rank])).toEqual([
            ["Ostrons", true, 2],
            ["Steel Meridian", true, -1],
            ["Radio Legion 3", false, 0],
        ]);
    });

    it("reads intrinsic ranks from LPS_ keys only", () => {
        const { intrinsics } = normalizeProfile(sample());

        expect(intrinsics.entries).toEqual([
            { key: "LPS_DRIFT_COMBAT", tree: "drifter", label: "Combat", rank: 2 },
            { key: "LPS_GUNNERY", tree: "railjack", label: "Gunnery", rank: 3 },
            { key: "LPS_PILOTING", tree: "railjack", label: "Piloting", rank: 5 },
        ]);
    });

    it("reports missing sections as unknown, never as zero", () => {
        const profile = normalizeProfile({ Results: [{}] } as RawProfile);

        expect(profile.displayName).toBeNull();
        expect(profile.masteryRank).toBeNull();
        expect(profile.stats.missionsCompleted).toBeNull();
        expect(profile.masteryXp.available).toBe(false);
        expect(profile.missions.available).toBe(false);
        expect(profile.syndicates.available).toBe(false);
        expect(profile.intrinsics.available).toBe(false);
        expect(profile.warnings).toEqual([]);
    });

    it("warns about sections with an unexpected shape", () => {
        const profile = normalizeProfile({
            Results: [{ Missions: "x", Affiliations: {}, PlayerSkills: [], LoadOutInventory: { XPInfo: 3 } }, {}],
        } as unknown as RawProfile);

        expect(profile.warnings).toHaveLength(5);
        expect(profile.missions.available).toBe(false);
    });

    it("strips platform glyphs from display names and rejects invalid ranks", () => {
        const profile = normalizeProfile({
            Results: [{ DisplayName: "Sample", PlayerLevel: -3 }],
        } as unknown as RawProfile);

        expect(profile.displayName).toBe("Sample");
        expect(profile.masteryRank).toBeNull();
    });
});

describe("identifier helpers", () => {
    it.each([
        ["/Lotus/Powersuits/Excalibur/Excalibur", "Excalibur"],
        ["/Lotus/Powersuits/Cowgirl/MesaPrime", "Mesa Prime"],
        ["/Lotus/Weapons/Tenno/Rifle/StartingRifle", "Starting Rifle"],
        ["/Lotus/Weapons/Tenno/Pistol/HHPistol2", "HH Pistol 2"],
    ])("humanizes %s as %s", (identifier, expected) => {
        expect(humanizeIdentifier(identifier)).toBe(expected);
    });

    it.each([
        ["/Lotus/Powersuits/Archwing/StaticArchwing/StaticArchwing", "archwing"],
        ["/Lotus/Powersuits/EntratiMech/ThanoTech", "necramech"],
        ["/Lotus/Powersuits/Rhino/Rhino", "warframe"],
        ["/Lotus/Types/Sentinels/SentinelWeapons/Gremlin", "weapon"],
        ["/Lotus/Types/Sentinels/SentinelPowersuits/TaxonPowerSuit", "companion"],
        ["/Lotus/Weapons/Grineer/LongGuns/GrineerAssaultRifle", "weapon"],
        ["/Lotus/Types/Vehicles/Hoverboard/HoverboardSuit", "other"],
    ])("infers the family of %s as %s", (identifier, family) => {
        expect(inferItemFamily(identifier)).toBe(family);
    });

    it("maps intrinsic keys and ignores point pools", () => {
        expect(intrinsicSkill("LPS_COMMAND")).toEqual({ tree: "railjack", label: "Command" });
        expect(intrinsicSkill("LPS_DRIFT_NEW_SKILL")).toEqual({ tree: "drifter", label: "New Skill" });
        expect(intrinsicSkill("LPP_SPACE")).toBeNull();
    });

    it("marks only curated syndicate names as verified", () => {
        expect(syndicateName("CetusSyndicate")).toEqual({ name: "Ostrons", verified: true });
        expect(syndicateName("SomeNewSyndicate")).toEqual({ name: "Some New", verified: false });
    });
});
