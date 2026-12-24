/**
 * Current Warframe world state (rotations, timers and limited-time activities), parsed by the
 * community WarframeStat.us API. Times are ISO strings; entries that have ended are left out.
 */

/** "untracked": the app does not track a requirement for this activity. */
export type ActivityAccessState = "met" | "unmet" | "unknown" | "untracked";

/** Whether your account can take part, from the roadmap's evidence. */
export interface ActivityAccess {
    state: ActivityAccessState;
    /** e.g. "Needs The New War" or "Open to everyone". */
    label: string;
    /** The roadmap objective that decides access, when there is one. */
    objectiveId: string | null;
}

export interface Fissure {
    id: string;
    node: string;
    missionType: string;
    enemy: string;
    /** Lith, Meso, Neo, Axi, Requiem or Omnia. */
    tier: string;
    tierNum: number;
    steelPath: boolean;
    /** Railjack Void Storm. */
    voidStorm: boolean;
    expiry: string;
}

export interface SortieMission {
    node: string;
    missionType: string;
    modifier: string;
    modifierDescription: string | null;
}

export interface Sortie {
    boss: string | null;
    faction: string | null;
    expiry: string;
    missions: SortieMission[];
    access: ActivityAccess;
}

export interface ArchonHunt {
    /** True when your spoiler setting hides it; boss and missions are then left out. */
    hidden: boolean;
    boss: string | null;
    expiry: string;
    missions: Array<{ node: string; missionType: string }>;
    access: ActivityAccess;
}

export interface NightwaveChallenge {
    id: string;
    title: string;
    description: string;
    reputation: number;
    kind: "daily" | "weekly" | "elite";
    expiry: string;
}

export interface Nightwave {
    season: number | null;
    expiry: string | null;
    challenges: NightwaveChallenge[];
}

export interface VoidTraderItem {
    item: string;
    ducats: number | null;
    credits: number | null;
}

export interface VoidTrader {
    character: string;
    location: string;
    activation: string;
    expiry: string;
    /** True while the trader is at the relay. */
    active: boolean;
    inventory: VoidTraderItem[];
}

export interface SteelPathReward {
    name: string;
    /** Steel Essence. */
    cost: number | null;
}

export interface SteelPathRotation {
    current: SteelPathReward | null;
    expiry: string | null;
    /** The following weeks' rewards, in order. */
    upcoming: SteelPathReward[];
    access: ActivityAccess;
}

export type WorldCycleId = "cetus" | "vallis" | "cambion" | "zariman" | "earth" | "duviri";

export interface WorldCycle {
    id: WorldCycleId;
    location: string;
    state: string;
    expiry: string;
    /** True when the state was carried forward from the cycle length because the source is behind. */
    projected: boolean;
    access: ActivityAccess;
}

export interface CircuitRewards {
    /** This week's Warframe choices in the normal Circuit. */
    normal: string[];
    /** This week's Incarnon Genesis choices in the Steel Path Circuit. */
    steelPath: string[];
    access: ActivityAccess;
}

export interface WorldAlert {
    id: string;
    title: string;
    node: string;
    missionType: string;
    faction: string | null;
    rewards: string[];
    expiry: string;
}

export interface WorldEvent {
    id: string;
    name: string;
    node: string | null;
    rewards: string[];
    expiry: string;
}

export interface Invasion {
    id: string;
    node: string;
    description: string;
    attackerRewards: string[];
    defenderRewards: string[];
    /** Progress toward the attacker's win, 0–100. */
    completion: number;
}

export type HighlightKind = "limited" | "weekly" | "daily" | "rotation";

/** An activity worth knowing about now, chosen by fixed rules and explained. */
export interface WorldHighlight {
    id: string;
    kind: HighlightKind;
    title: string;
    detail: string;
    /** The time shown: when it ends, or when it starts for something not here yet. */
    expiry: string | null;
    timing: "ends" | "starts";
    access: ActivityAccess;
    /** Section id on the World State page. */
    section: string;
}

export interface WorldStateView {
    available: boolean;
    platform: "pc";
    /** When this app last fetched the world state successfully. */
    fetchedAt: string | null;
    /** When the source generated the data. */
    sourceTimestamp: string | null;
    /** True when the source data is old or the last update failed. */
    stale: boolean;
    lastError: string | null;
    /** Earliest time a manual refresh is accepted. */
    nextRefreshAllowedAt: string | null;
    attribution: string;
    sourceUrl: string;
    highlights: WorldHighlight[];
    fissures: Fissure[];
    sortie: Sortie | null;
    archonHunt: ArchonHunt | null;
    nightwave: Nightwave | null;
    voidTrader: VoidTrader | null;
    steelPath: SteelPathRotation | null;
    cycles: WorldCycle[];
    circuit: CircuitRewards | null;
    alerts: WorldAlert[];
    events: WorldEvent[];
    invasions: Invasion[];
    /** Sections the source did not provide or that failed to parse, by name. */
    unavailable: string[];
}
