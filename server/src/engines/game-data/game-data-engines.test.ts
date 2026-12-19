import { describe, expect, it } from "vitest";

import type { RawProfile } from "../../integrations/warframe-profile/profile-document.js";
import { buildSampleProfile } from "../../test/fixtures/profile.js";
import { fixtureDataset } from "../../test/fixtures/wfcd.js";
import { normalizeProfile } from "../profile/normalize-profile.js";
import { toCodexDetail, type StoredGameItem } from "./codex-detail.js";
import { enrichProfile } from "./enrich-profile.js";
import { familyFromMetadata, toGameItemRows } from "./game-items.js";

const imported = () => toGameItemRows(fixtureDataset().files);
const byId = () => new Map<string, StoredGameItem>(imported().rows.map((row) => [row.uniqueName, row]));
const source = { name: "WFCD warframe-items", ref: "abc", fetchedAt: "2026-12-19T00:00:00.000Z" };

describe("toGameItemRows", () => {
    it("validates entries, keeps the first file for duplicates and counts per file", () => {
        const result = imported();

        expect(result.skipped).toBe(1);
        expect(result.duplicates).toBe(1);
        expect(result.rows.find((row) => row.uniqueName === "/Lotus/Powersuits/Excalibur/Excalibur")?.name).toBe("Excalibur");
        expect(result.files.find((file) => file.file === "Primary")?.items).toBe(2);
    });

    it("normalizes columns, lowercases names and only accepts https wiki links", () => {
        const rows = byId();

        expect(rows.get("/Lotus/Weapons/Tenno/Rifle/StartingRifle")).toMatchObject({
            nameLower: "mk1-braton",
            wikiUrl: null,
            masterable: true,
            sourceFile: "Primary",
        });
        expect(rows.get("/Lotus/Powersuits/Excalibur/Excalibur")?.wikiUrl).toBe("https://wiki.warframe.com/w/Excalibur");
    });

    it("tolerates wrongly typed optional fields", () => {
        const result = toGameItemRows([
            { file: "Misc", items: [{ uniqueName: "/X", name: "X", category: "Misc", masteryReq: "high", tradable: "yes" }] },
        ]);

        expect(result.rows[0]).toMatchObject({ masteryReq: null, tradable: false });
    });

    it("maps metadata categories to profile families", () => {
        expect(familyFromMetadata("Warframes", "Necramech")).toBe("necramech");
        expect(familyFromMetadata("Warframes", "Warframe")).toBe("warframe");
        expect(familyFromMetadata("Arch-Gun", "Arch-Gun")).toBe("weapon");
        expect(familyFromMetadata("Pets", "Pets")).toBe("companion");
        expect(familyFromMetadata("Misc", "Amp")).toBe("other");
    });
});

describe("toCodexDetail", () => {
    it("builds a Warframe view with stats, cleaned ability text and component drops", () => {
        const rows = byId();
        const detail = toCodexDetail(rows.get("/Lotus/Powersuits/Excalibur/Excalibur")!, rows, source);

        expect(detail.stats).toContainEqual({ label: "Health", value: "300" });
        expect(detail.abilities[0]).toEqual({ name: "Slash Dash", description: "Dash between enemies slashing." });
        expect(detail.maxRank).toBe(30);
        expect(detail.components[0]).toMatchObject({ name: "Chassis", count: 1, totalDrops: 1 });
    });

    it("formats weapon stats and uses the item's own rank cap", () => {
        const rows = byId();
        const braton = toCodexDetail(rows.get("/Lotus/Weapons/Tenno/Rifle/StartingRifle")!, rows, source);
        const bonewidow = toCodexDetail(rows.get("/Lotus/Powersuits/EntratiMech/ThanoTech")!, rows, source);

        expect(braton.stats).toEqual(
            expect.arrayContaining([
                { label: "Critical chance", value: "8%" },
                { label: "Critical multiplier", value: "1.6×" },
                { label: "Status chance", value: "16%" },
                { label: "Riven disposition", value: "5 / 5" },
            ])
        );
        expect(bonewidow.maxRank).toBe(40);
    });

    it("sorts drops by chance and reads mod max-rank effects", () => {
        const rows = byId();
        const serration = toCodexDetail(rows.get("/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod")!, rows, source);

        expect(serration.drops.map((drop) => drop.chance)).toEqual([11.06, 4.5]);
        expect(serration.maxRank).toBe(10);
        expect(serration.maxRankEffects).toEqual(["+165% Damage"]);
    });

    it("lists relic rewards rarest first and links components to their parents", () => {
        const rows = byId();
        const relic = toCodexDetail(rows.get("/Lotus/Types/Game/Projections/T1VoidProjectionA1Bronze")!, rows, source);
        const chassis = toCodexDetail(rows.get("/Lotus/Types/Recipes/WarframeRecipes/ExcaliburChassisComponent")!, rows, source);

        expect(relic.relicRewards.map((reward) => reward.name)).toEqual(["Braton Prime Receiver", "Forma Blueprint"]);
        expect(relic.vaulted).toBe(true);
        expect(chassis.usedIn).toEqual([{ uniqueName: "/Lotus/Powersuits/Excalibur/Excalibur", name: "Excalibur" }]);
    });

    it("describes Star Chart nodes", () => {
        const rows = byId();
        expect(toCodexDetail(rows.get("SolNode27")!, rows, source).stats).toEqual([
            { label: "System", value: "Earth" },
            { label: "Enemy level", value: "1–3" },
        ]);
    });
});

describe("enrichProfile", () => {
    it("replaces names and families for known items and keeps the rest inferred", () => {
        const profile = normalizeProfile(buildSampleProfile() as unknown as RawProfile);
        const metadata = new Map(
            imported().rows.map((row) => [row.uniqueName, row])
        );

        const { profile: enriched, matched } = enrichProfile(profile, metadata);

        expect(matched).toBe(2);
        const braton = enriched.masteryXp.items.find((item) => item.itemType.endsWith("StartingRifle"));
        expect(braton).toMatchObject({ name: "Mk1-Braton", nameSource: "metadata", family: "weapon", maxRank: 30 });
        const kubrow = enriched.masteryXp.items.find((item) => item.itemType.includes("KubrowPet"));
        expect(kubrow?.nameSource).toBe("identifier");
        expect(enriched.masteryXp.itemCount).toBe(profile.masteryXp.itemCount);
    });

    it("names unverified syndicates from reference data and keeps curated names", () => {
        const profile = normalizeProfile(buildSampleProfile() as unknown as RawProfile);
        const names = new Map([
            ["RadioLegion3Syndicate", "Nightwave (sample)"],
            ["CetusSyndicate", "Should not replace"],
        ]);

        const { profile: enriched } = enrichProfile(profile, new Map(), names);
        const byTag = new Map(enriched.syndicates.entries.map((entry) => [entry.tag, entry]));

        expect(byTag.get("RadioLegion3Syndicate")).toMatchObject({ name: "Nightwave (sample)", nameVerified: true });
        expect(byTag.get("CetusSyndicate")).toMatchObject({ name: "Ostrons", nameVerified: true });
    });
});

describe("disambiguation details", () => {
    it("labels mod variants, components and nodes", () => {
        const result = toGameItemRows([
            {
                file: "Mods",
                items: [
                    { uniqueName: "/Lotus/Upgrades/Mods/Rifle/Beginner/WeaponDamageAmountModBeginner", name: "Serration", category: "Mods", fusionLimit: 3 },
                    { uniqueName: "/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod", name: "Serration", category: "Mods", fusionLimit: 10 },
                ],
            },
            ...fixtureDataset().files,
        ]);
        const detail = (id: string) => result.rows.find((row) => row.uniqueName === id)?.detail;

        expect(detail("/Lotus/Upgrades/Mods/Rifle/Beginner/WeaponDamageAmountModBeginner")).toBe("Max rank 3 · Beginner variant");
        expect(detail("/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod")).toBe("Max rank 10");
        expect(detail("/Lotus/Types/Recipes/WarframeRecipes/ExcaliburChassisComponent")).toBe("For Excalibur");
        expect(detail("SolNode27")).toBe("Earth node");
        expect(detail("/Lotus/Powersuits/Excalibur/Excalibur")).toBeNull();
    });

    it("splits effect text on literal and real line breaks", () => {
        const rows = toGameItemRows([
            {
                file: "Arcanes",
                items: [{ uniqueName: "/A", name: "Arcane Test", category: "Arcanes", levelStats: [{ stats: ["On Pickup:\\n60% chance\nto heal\\n+1 Revive", "+1 Revive"] }] }],
            },
        ]).rows;

        expect(toCodexDetail(rows[0]!, new Map(), source).maxRankEffects).toEqual(["On Pickup:", "60% chance", "to heal", "+1 Revive"]);
    });
});
