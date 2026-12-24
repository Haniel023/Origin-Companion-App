import type { EffortRange, ObjectiveAlternative, ObjectiveSource, ObjectiveTrack } from "@origin-companion/shared";

import type { Condition } from "./conditions.js";

/**
 * Curated starter objectives. Requirements are deliberately conservative:
 * only links we are confident of are encoded, and each objective tells the
 * player to check current requirements in game or on the Warframe Wiki.
 * None of these are presented as confirmed needs of a particular account;
 * the planner evaluates them against evidence first.
 */
export interface ObjectiveDefinition {
    id: string;
    tracks: ObjectiveTrack[];
    title: string;
    why: string;
    how: string[];
    prerequisites: Condition[];
    completion: Condition;
    effort: EffortRange;
    /** 0–10: how much it moves the account forward. */
    impact: number;
    /** 0–10: time pressure (world-state driven objectives arrive in Phase 8). */
    urgency?: number;
    alternatives?: ObjectiveAlternative[];
    sources: ObjectiveSource[];
    spoilerLevel: 0 | 1 | 2;
    /** Set when it can lead to Platinum through trading; the text says how. Prices come from the Market page. */
    platinum?: string;
}

const wiki = (page: string): ObjectiveSource => ({
    label: `Warframe Wiki: ${decodeURIComponent(page).replace(/_/g, " ")}`,
    url: `https://wiki.warframe.com/w/${page}`,
});

const QUEST = {
    vorsPrize: { quest: "/Lotus/Types/Keys/VorsPrize/VorsPrizeQuestKeyChain", name: "Vor's Prize" },
    onceAwake: { quest: "/Lotus/Types/Keys/InfestedIntroQuest/InfestedIntroQuestKeyChain", name: "Once Awake" },
    archwing: { quest: "/Lotus/Types/Keys/ArchwingQuest/ArchwingQuestKeyChain", name: "The Archwing" },
    natah: { quest: "/Lotus/Types/Keys/SentientQuest/SentientQuestKeyChain", name: "Natah" },
    secondDream: { quest: "/Lotus/Types/Keys/OrokinMoonQuest/OrokinMoonQuestKeyChain", name: "The Second Dream" },
    warWithin: { quest: "/Lotus/Types/Keys/WarWithinQuest/WarWithinQuestKeyChain", name: "The War Within" },
    chainsOfHarrow: { quest: "/Lotus/Types/Keys/PriestFrameQuest/PriestQuestKeyChain", name: "Chains Of Harrow" },
    sacrifice: { quest: "/Lotus/Types/Keys/SacrificeQuest/SacrificeQuestKeyChain", name: "The Sacrifice" },
    newWar: { quest: "/Lotus/Types/Keys/NewWarQuest/NewWarQuestKeyChain", name: "The New War" },
    zariman: { quest: "/Lotus/Types/Keys/ZarimanQuest/ZarimanQuestKeyChain", name: "Angels Of The Zariman" },
    heartOfDeimos: {
        quest: "/Lotus/Types/Keys/InfestedMicroplanetQuest/InfestedMicroplanetQuestKeyChain",
        name: "Heart Of Deimos",
    },
    duviri: { quest: "/Lotus/Types/Keys/DuviriQuest/DuviriQuestKeyChain", name: "The Duviri Paradox" },
    risingTide: { quest: "/Lotus/Types/Keys/RailJackBuildQuest/RailjackBuildQuestKeyChain", name: "Rising Tide" },
} as const;

const quest = (key: keyof typeof QUEST): Condition => ({ type: "quest", ...QUEST[key] });
const objective = (id: string): Condition => ({ type: "objective", id });

/** Star Chart regions counted for "complete the Star Chart" (curated; check the wiki after major updates). */
export const CORE_REGIONS = [
    "Mercury",
    "Venus",
    "Earth",
    "Lua",
    "Mars",
    "Phobos",
    "Deimos",
    "Ceres",
    "Jupiter",
    "Europa",
    "Saturn",
    "Uranus",
    "Neptune",
    "Pluto",
    "Sedna",
    "Eris",
    "Void",
    "Kuva Fortress",
];

const FACTION_SYNDICATES = [
    "SteelMeridianSyndicate",
    "ArbitersSyndicate",
    "CephalonSudaSyndicate",
    "PerrinSyndicate",
    "RedVeilSyndicate",
    "NewLokaSyndicate",
];

const CHECK_QUEST = "Check the quest's current requirements in the Codex or on the Warframe Wiki before starting.";

export const OBJECTIVE_CATALOG: ObjectiveDefinition[] = [
    // Story
    {
        id: "quest-vors-prize",
        tracks: ["story"],
        title: "Complete Vor's Prize",
        why: "The opening quest. It unlocks the first Star Chart regions and the core systems of the Orbiter.",
        how: ["Start it from the quest list in your Orbiter's Codex if it is not finished."],
        prerequisites: [],
        completion: quest("vorsPrize"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 9,
        sources: [wiki("Vor%27s_Prize")],
        spoilerLevel: 0,
    },
    {
        id: "quest-once-awake",
        tracks: ["story"],
        title: "Complete Once Awake",
        why: "A short early quest that continues the opening story.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-vors-prize")],
        completion: quest("onceAwake"),
        effort: { minHours: 0.5, maxHours: 1 },
        impact: 4,
        sources: [wiki("Once_Awake")],
        spoilerLevel: 0,
    },
    {
        id: "quest-the-archwing",
        tracks: ["story", "special-systems"],
        title: "Complete The Archwing",
        why: "Gives you an Archwing, which Archwing missions and some later content need.",
        how: [CHECK_QUEST, "Expect to craft parts, so gather resources first."],
        prerequisites: [objective("quest-vors-prize")],
        completion: quest("archwing"),
        effort: { minHours: 1, maxHours: 3 },
        impact: 6,
        sources: [wiki("The_Archwing")],
        spoilerLevel: 0,
    },
    {
        id: "quest-natah",
        tracks: ["story"],
        title: "Complete Natah",
        why: "Starts the main story chain that leads to The Second Dream.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-vors-prize")],
        completion: quest("natah"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 7,
        sources: [wiki("Natah")],
        spoilerLevel: 1,
    },
    {
        id: "quest-second-dream",
        tracks: ["story", "operator"],
        title: "Complete The Second Dream",
        why: "A major story quest that unlocks a system used across the rest of the game.",
        how: [CHECK_QUEST, "Play it without spoilers if you can; it is one of the game's key story moments."],
        prerequisites: [objective("quest-natah")],
        completion: quest("secondDream"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 10,
        sources: [wiki("The_Second_Dream")],
        spoilerLevel: 1,
    },
    {
        id: "quest-war-within",
        tracks: ["story", "operator"],
        title: "Complete The War Within",
        why: "Continues the main story and unlocks Kuva content such as Kuva Liches.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-second-dream")],
        completion: quest("warWithin"),
        effort: { minHours: 1, maxHours: 3 },
        impact: 9,
        sources: [wiki("The_War_Within")],
        spoilerLevel: 1,
    },
    {
        id: "quest-chains-of-harrow",
        tracks: ["story"],
        title: "Complete Chains of Harrow",
        why: "A story quest that rewards the Harrow Warframe blueprint.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-war-within")],
        completion: quest("chainsOfHarrow"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 4,
        sources: [wiki("Chains_of_Harrow")],
        spoilerLevel: 1,
    },
    {
        id: "quest-sacrifice",
        tracks: ["story"],
        title: "Complete The Sacrifice",
        why: "A story quest with a Warframe reward, and a step towards The New War.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-war-within")],
        completion: quest("sacrifice"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 6,
        sources: [wiki("The_Sacrifice")],
        spoilerLevel: 1,
    },
    {
        id: "quest-new-war",
        tracks: ["story", "endgame"],
        title: "Complete The New War",
        why: "The major cinematic quest. It opens weekly endgame activities and later story content.",
        how: [CHECK_QUEST, "It has several earlier quests as requirements; the Wiki lists the current set."],
        prerequisites: [objective("quest-war-within"), objective("quest-sacrifice")],
        completion: quest("newWar"),
        effort: { minHours: 3, maxHours: 6 },
        impact: 9,
        sources: [wiki("The_New_War")],
        spoilerLevel: 1,
    },
    {
        id: "quest-angels-zariman",
        tracks: ["story", "factions"],
        title: "Complete Angels of the Zariman",
        why: "Unlocks the Zariman and its syndicate, The Holdfasts.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-new-war")],
        completion: quest("zariman"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 6,
        sources: [wiki("Angels_of_the_Zariman")],
        spoilerLevel: 1,
    },
    {
        id: "quest-heart-of-deimos",
        tracks: ["story", "factions", "special-systems"],
        title: "Complete Heart of Deimos",
        why: "Opens the Necralisk on Deimos and the Entrati, who sell the Helminth Segment and Necramech parts.",
        how: [CHECK_QUEST],
        prerequisites: [objective("quest-vors-prize")],
        completion: quest("heartOfDeimos"),
        effort: { minHours: 1, maxHours: 2 },
        impact: 8,
        sources: [wiki("Heart_of_Deimos")],
        spoilerLevel: 0,
    },
    {
        id: "quest-duviri-paradox",
        tracks: ["story", "operator"],
        title: "Complete The Duviri Paradox",
        why: "Unlocks Duviri, its rotating rewards and the Drifter's intrinsics.",
        how: [CHECK_QUEST],
        prerequisites: [],
        completion: quest("duviri"),
        effort: { minHours: 2, maxHours: 4 },
        impact: 6,
        sources: [wiki("The_Duviri_Paradox")],
        spoilerLevel: 1,
    },
    {
        id: "quest-rising-tide",
        tracks: ["special-systems"],
        title: "Build a Railjack (Rising Tide)",
        why: "Lets you fly Empyrean missions and rank Railjack intrinsics.",
        how: [CHECK_QUEST, "It needs a clan Dojo with a Dry Dock and a lot of resources; gather them before starting."],
        prerequisites: [],
        completion: quest("risingTide"),
        effort: { minHours: 3, maxHours: 10 },
        impact: 5,
        sources: [wiki("Rising_Tide")],
        spoilerLevel: 0,
    },

    // Star Chart and endgame access
    {
        id: "star-chart-complete",
        tracks: ["star-chart", "mastery"],
        title: "Complete every Star Chart node",
        why: "Unlocks the Steel Path and Arbitrations, and each first node completion gives mastery.",
        how: [
            "Work region by region; the Star Chart page shows which nodes have no completion record.",
            "Mark nodes complete there if your profile is missing a record you know you have.",
        ],
        // Every planet is behind a junction.
        prerequisites: [objective("star-chart-junctions")],
        completion: {
            type: "any",
            label: "Star Chart complete",
            conditions: [
                { type: "regions-complete", regions: CORE_REGIONS, label: "All core Star Chart nodes" },
                { type: "steel-path-records" },
            ],
        },
        effort: { minHours: 20, maxHours: 60 },
        impact: 9,
        sources: [wiki("Star_Chart"), wiki("The_Steel_Path")],
        spoilerLevel: 0,
    },
    {
        id: "star-chart-junctions",
        tracks: ["star-chart", "mastery"],
        title: "Complete all 13 junctions",
        why: "Junctions connect the planets, and each first junction victory gives 1,000 mastery.",
        how: [
            "Each junction lists its own tasks; check them in the Star Chart in game.",
            "Several junctions need a finished quest, so the story and the Star Chart advance together.",
        ],
        // Quest tasks on the junction pages (Warframe Wiki, checked 2026-12-24): Mars (Once Awake), Jupiter
        // (Heart of Deimos), Saturn (The Archwing), Neptune (Natah), Pluto (The Second Dream), Eris (The War
        // Within) and Sedna (The Rising Tide). Venus and Mercury need quests this catalog does not track.
        prerequisites: [
            objective("quest-once-awake"),
            objective("quest-heart-of-deimos"),
            objective("quest-the-archwing"),
            objective("quest-natah"),
            objective("quest-second-dream"),
            objective("quest-war-within"),
            objective("quest-rising-tide"),
        ],
        completion: { type: "junctions", min: 13 },
        effort: { minHours: 5, maxHours: 15 },
        impact: 7,
        sources: [wiki("Junction"), wiki("Mastery_Rank"), wiki("Neptune_Junction"), wiki("Sedna_Junction")],
        spoilerLevel: 0,
    },
    {
        id: "steel-path",
        tracks: ["combat", "endgame", "star-chart"],
        title: "Start the Steel Path",
        why: "Harder versions of every node with Steel Essence rewards and separate mastery.",
        how: ["Bring well-modded gear; enemies are much stronger.", "Start with nodes you know well."],
        prerequisites: [objective("star-chart-complete")],
        completion: { type: "steel-path-records" },
        effort: { minHours: 1, maxHours: 2 },
        impact: 8,
        sources: [wiki("The_Steel_Path")],
        spoilerLevel: 0,
    },
    {
        id: "arbitrations",
        tracks: ["combat", "endgame"],
        title: "Run Arbitrations",
        why: "Arbitration Honors trade Vitus Essence for Galvanized mods and other upgrades.",
        how: ["The Arbitration mission rotates every hour; check World State once it is available."],
        prerequisites: [objective("star-chart-complete")],
        completion: { type: "manual", label: "Arbitrations played" },
        effort: { minHours: 1, maxHours: 2 },
        impact: 7,
        sources: [wiki("Arbitrations")],
        spoilerLevel: 0,
    },
    {
        id: "galvanized-chamber",
        tracks: ["combat", "economy"],
        title: "Get Galvanized Chamber",
        why: "A strong rifle multishot mod that grows with kills; a common upgrade for primary builds.",
        how: [
            "Confirm you can reach Arbitrations (Star Chart complete) or trade (MR 2).",
            "Compare farming Vitus Essence with buying it from players before committing.",
        ],
        prerequisites: [
            {
                type: "any",
                label: "Arbitrations access or trading",
                conditions: [objective("star-chart-complete"), { type: "mastery-rank", min: 2 }],
            },
        ],
        completion: { type: "manual", label: "Galvanized Chamber obtained" },
        effort: { minHours: 2, maxHours: 8 },
        impact: 7,
        alternatives: [
            { kind: "farm", label: "Arbitration Honors", detail: "Earn Vitus Essence in Arbitrations; check the current price in game." },
            { kind: "trade", label: "Buy from players", detail: "Trade for it with Platinum; check current prices before buying." },
        ],
        sources: [wiki("Galvanized_Chamber"), wiki("Arbitrations")],
        spoilerLevel: 0,
    },
    {
        id: "kuva-lich",
        tracks: ["combat", "endgame", "mastery"],
        title: "Defeat a Kuva Lich",
        why: "Rewards a Kuva weapon, which ranks to 40 for extra mastery, and an Ephemera.",
        how: ["Read up on Requiem mods before starting; the fight takes several missions."],
        prerequisites: [objective("quest-war-within")],
        completion: { type: "manual", label: "Kuva Lich defeated" },
        effort: { minHours: 4, maxHours: 10 },
        impact: 7,
        sources: [wiki("Kuva_Lich")],
        spoilerLevel: 1,
    },
    {
        id: "archon-hunts",
        tracks: ["endgame", "combat"],
        title: "Complete an Archon Hunt",
        why: "A weekly mission that rewards Archon Shards, which permanently upgrade Warframes.",
        how: ["It resets weekly; plan one run per week."],
        prerequisites: [objective("quest-new-war")],
        completion: { type: "manual", label: "Archon Hunt completed" },
        effort: { minHours: 1, maxHours: 1.5 },
        impact: 8,
        sources: [wiki("Archon_Hunt")],
        spoilerLevel: 2,
    },

    // Combat systems and factions
    {
        id: "helminth",
        tracks: ["combat", "special-systems", "factions"],
        title: "Build the Helminth",
        why: "Lets you subsume Warframe abilities and add them to other Warframes.",
        how: [
            "Raise Entrati standing in the Necralisk, then buy the Helminth Segment from Son.",
            "Check the Helminth page for the current rank and Mastery Rank requirements.",
        ],
        prerequisites: [
            objective("quest-heart-of-deimos"),
            { type: "mastery-rank", min: 8 },
            objective("entrati-rank"),
        ],
        completion: { type: "manual", label: "Helminth installed" },
        effort: { minHours: 6, maxHours: 20 },
        impact: 9,
        sources: [wiki("Helminth")],
        spoilerLevel: 0,
    },
    {
        id: "entrati-rank",
        tracks: ["factions"],
        title: "Reach rank 5 with the Entrati",
        why: "Needed for the Helminth Segment and opens the rest of the Necralisk's rewards.",
        how: ["Standing comes from Cambion Drift bounties and trading Deimos tokens."],
        prerequisites: [objective("quest-heart-of-deimos")],
        completion: { type: "syndicate-rank", tags: ["EntratiSyndicate"], min: 5, label: "Entrati rank 5" },
        effort: { minHours: 6, maxHours: 15 },
        impact: 7,
        sources: [wiki("Entrati")],
        spoilerLevel: 0,
    },
    {
        id: "ostrons-rank",
        tracks: ["factions"],
        title: "Reach rank 5 with the Ostrons",
        why: "Opens more of Cetus's vendors, including Zaw components.",
        how: ["Standing comes from Plains of Eidolon bounties, fish and gems; the daily cap limits how fast you rank."],
        prerequisites: [],
        completion: { type: "syndicate-rank", tags: ["CetusSyndicate"], min: 5, label: "Ostrons rank 5" },
        effort: { minHours: 8, maxHours: 20 },
        impact: 5,
        sources: [wiki("Ostron")],
        spoilerLevel: 0,
    },
    {
        id: "faction-syndicate",
        tracks: ["factions"],
        title: "Reach the top rank with a faction syndicate",
        why: "Unlocks augment mods, syndicate weapons and other rewards from that syndicate.",
        how: ["Equip the syndicate's sigil to earn standing in any mission.", "Allied and opposed syndicates move with it; pick one to focus on."],
        prerequisites: [],
        completion: { type: "syndicate-rank", tags: FACTION_SYNDICATES, min: 5, label: "Rank 5 with a faction syndicate" },
        effort: { minHours: 10, maxHours: 30 },
        impact: 6,
        sources: [wiki("Syndicates")],
        spoilerLevel: 0,
        platinum: "Syndicate augment mods can be traded to other players.",
    },

    // Operator and special systems
    {
        id: "focus-school",
        tracks: ["operator"],
        title: "Level a Focus school",
        why: "Focus passives strengthen both your Operator and your Warframe.",
        how: ["Check the Focus page for how to earn Focus efficiently."],
        prerequisites: [objective("quest-second-dream")],
        completion: { type: "manual", label: "Focus school levelled" },
        effort: { minHours: 3, maxHours: 10 },
        impact: 7,
        sources: [wiki("Focus")],
        spoilerLevel: 2,
    },
    {
        id: "drifter-intrinsics",
        tracks: ["operator", "mastery"],
        title: "Rank Drifter intrinsics",
        why: "They improve Duviri activities, and every intrinsic rank gives 1,500 mastery.",
        how: ["Intrinsics come from playing Duviri activities."],
        prerequisites: [objective("quest-duviri-paradox")],
        completion: { type: "intrinsics", tree: "drifter", min: 40, label: "All Drifter intrinsic ranks" },
        effort: { minHours: 10, maxHours: 30 },
        impact: 4,
        sources: [wiki("Intrinsics"), wiki("Mastery_Rank")],
        spoilerLevel: 1,
    },
    {
        id: "railjack-intrinsics",
        tracks: ["special-systems", "mastery"],
        title: "Rank Railjack intrinsics",
        why: "They unlock Railjack abilities, and every intrinsic rank gives 1,500 mastery.",
        how: [
            "Intrinsic points come from Railjack missions.",
            "Your own Railjack comes from The Rising Tide quest; check the Railjack page for how to join other crews before that.",
        ],
        // Not a hard requirement: crew members on other players' Railjacks also earn intrinsics.
        prerequisites: [],
        completion: { type: "intrinsics", tree: "railjack", min: 50, label: "All Railjack intrinsic ranks" },
        effort: { minHours: 15, maxHours: 40 },
        impact: 4,
        sources: [wiki("Intrinsics"), wiki("Mastery_Rank")],
        spoilerLevel: 0,
    },
    {
        id: "necramech",
        tracks: ["special-systems", "mastery"],
        title: "Build a Necramech",
        why: "A powerful mech for open-world and other missions; Necramechs give mastery up to rank 40.",
        how: ["Parts come from the Necraloid syndicate and Deimos activities; check the Necramech page."],
        prerequisites: [objective("quest-heart-of-deimos")],
        completion: { type: "item-type-levelled", itemType: "Necramech", label: "Necramech levelled" },
        effort: { minHours: 10, maxHours: 20 },
        impact: 5,
        sources: [wiki("Necramech")],
        spoilerLevel: 0,
    },

    // Mastery and economy
    {
        id: "mastery-rank-trading",
        tracks: ["economy", "mastery"],
        title: "Reach Mastery Rank 2 to trade",
        why: "Trading with other players needs Mastery Rank 2.",
        how: ["Level any new weapons or Warframes to 30, then take the rank test in your Orbiter."],
        prerequisites: [],
        completion: { type: "mastery-rank", min: 2 },
        effort: { minHours: 2, maxHours: 5 },
        impact: 6,
        sources: [wiki("Trading"), wiki("Mastery_Rank")],
        spoilerLevel: 0,
        platinum: "Trading with other players needs Mastery Rank 2.",
    },
    {
        id: "void-relics",
        tracks: ["economy"],
        title: "Open Void Relics in fissures",
        why: "Prime parts come from relics, and they are the most common tradable reward.",
        how: ["Void Fissures rotate; refine relics with Void Traces for better odds of rare parts."],
        prerequisites: [],
        completion: { type: "manual", label: "Relics opened" },
        effort: { minHours: 1, maxHours: 2 },
        impact: 6,
        sources: [wiki("Void_Relic"), wiki("Void_Fissure")],
        spoilerLevel: 0,
        platinum: "Prime parts and relics can be traded to other players.",
    },
];
