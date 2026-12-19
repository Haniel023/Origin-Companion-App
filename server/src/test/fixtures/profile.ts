/**
 * Synthetic profile viewing data shaped like Warframe's public endpoint.
 * Every identifier here is invented; never put real account IDs or names in fixtures.
 */
export const SAMPLE_ACCOUNT_ID = "0123456789abcdef01234567";
export const OTHER_ACCOUNT_ID = "fedcba9876543210fedcba98";

export interface SampleProfileOptions {
    accountId?: string | null;
    displayName?: string;
    masteryRank?: number;
    timePlayedSec?: number;
}

export function buildSampleProfile(options: SampleProfileOptions = {}) {
    const accountId = options.accountId === undefined ? SAMPLE_ACCOUNT_ID : options.accountId;

    return {
        Results: [
            {
                ...(accountId === null ? {} : { AccountId: { $oid: accountId } }),
                DisplayName: options.displayName ?? "SampleTenno",
                PlayerLevel: options.masteryRank ?? 12,
                LoadOutInventory: {
                    XPInfo: [
                        { ItemType: "/Lotus/Powersuits/Excalibur/Excalibur", XP: 900_000 },
                        { ItemType: "/Lotus/Powersuits/Cowgirl/MesaPrime", XP: 1_600_000 },
                        { ItemType: "/Lotus/Weapons/Tenno/Rifle/StartingRifle", XP: 450_000 },
                        { ItemType: "/Lotus/Types/Sentinels/SentinelWeapons/Gremlin", XP: 200_000 },
                        { ItemType: "/Lotus/Types/Game/KubrowPet/HunterKubrowPetPowerSuit", XP: 300_000 },
                        { ItemType: "/Lotus/Powersuits/Archwing/StaticArchwing/StaticArchwing", XP: 120_000 },
                    ],
                },
                Missions: [
                    { Tag: "SolNode27", Completes: 3 },
                    { Tag: "SolNode63", Completes: 1 },
                    { Tag: "SolNode85", Completes: 0 },
                    { Tag: "EarthToVenusJunction", Completes: 1 },
                    { Tag: "SolNode27", Completes: 2, Tier: 1 },
                ],
                Affiliations: [
                    { Tag: "CetusSyndicate", Standing: 12_000, Title: 2 },
                    { Tag: "RadioLegion3Syndicate", Standing: 0, Title: 0 },
                    { Tag: "SteelMeridianSyndicate", Standing: -5_000, Title: -1 },
                ],
                PlayerSkills: {
                    LPS_PILOTING: 5,
                    LPS_GUNNERY: 3,
                    LPS_DRIFT_COMBAT: 2,
                    LPP_SPACE: 123_456,
                    LPP_DRIFTER: 65_432,
                },
            },
        ],
        Stats: {
            MissionsCompleted: 321,
            TimePlayedSec: options.timePlayedSec ?? 360_000.5,
            Rank: 12,
            PlayerLevel: 12,
        },
        XpComponents: [],
        TechProjects: [],
    };
}

export function sampleProfileJson(options: SampleProfileOptions = {}): string {
    return JSON.stringify(buildSampleProfile(options));
}
