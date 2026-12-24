import type {
    ActivityAccess,
    ArchonHunt,
    CircuitRewards,
    Fissure,
    Invasion,
    Nightwave,
    NightwaveChallenge,
    Sortie,
    SteelPathReward,
    SteelPathRotation,
    VoidTrader,
    WorldAlert,
    WorldCycle,
    WorldCycleId,
    WorldEvent,
    WorldHighlight,
} from "@origin-companion/shared";
import { z } from "zod";

import type { SolNodeInfo } from "../game-data/reference.js";

/**
 * Turns the WarframeStat.us document into the app's world state. Every section is validated on its
 * own and entries that fail are skipped, so one changed field never hides the whole page. Entries
 * that have ended by `now` are left out.
 */

const MINUTE = 60_000;
/** The source is considered behind once its own timestamp is this old. */
export const SOURCE_STALE_AFTER_MS = 30 * MINUTE;
/** Cycles are carried forward from their lengths for at most this long. */
export const MAX_PROJECTION_MS = 12 * 60 * MINUTE;
const BARO_SOON_MS = 3 * 24 * 60 * MINUTE;

const date = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");
const text = z.string().trim().min(1);

const countedItem = z.object({ count: z.number().optional(), type: text });
const rawReward = z
    .object({
        countedItems: z.array(z.unknown()).optional(),
        items: z.array(z.unknown()).optional(),
        credits: z.number().optional(),
        asString: z.string().optional(),
    })
    .partial();

const rawFissure = z.object({
    id: text,
    node: text,
    missionType: text,
    enemy: z.string().optional(),
    tier: text,
    tierNum: z.number(),
    expiry: date,
    isHard: z.boolean().optional(),
    isStorm: z.boolean().optional(),
});
const rawSortie = z.object({
    boss: z.string().optional(),
    faction: z.string().optional(),
    expiry: date,
    variants: z.array(
        z.object({ node: text, missionType: text, modifier: text, modifierDescription: z.string().optional() })
    ),
});
const rawArchonHunt = z.object({
    boss: z.string().optional(),
    expiry: date,
    missions: z.array(z.object({ node: text, type: text })),
});
const rawChallenge = z.object({
    id: text,
    title: text,
    desc: z.string(),
    reputation: z.number(),
    isDaily: z.boolean().optional(),
    isElite: z.boolean().optional(),
    expiry: date,
});
const rawNightwave = z.object({
    season: z.number().optional(),
    expiry: date.optional(),
    activeChallenges: z.array(z.unknown()),
});
const rawVoidTrader = z.object({
    character: text,
    location: text,
    activation: date,
    expiry: date,
    inventory: z.array(z.unknown()).default([]),
});
const rawTraderItem = z.object({ item: text, ducats: z.number().nullish(), credits: z.number().nullish() });
const rawSteelReward = z.object({ name: text, cost: z.number().nullish() });
const rawSteelPath = z.object({
    currentReward: z.unknown().optional(),
    expiry: date.optional(),
    rotation: z.array(z.unknown()).default([]),
});
const rawCycle = z.object({ state: text, expiry: date });
const rawDuviri = rawCycle.extend({
    choices: z.array(z.object({ category: z.string(), categoryKey: z.string().optional(), choices: z.array(z.string()) })).default([]),
});
const rawAlert = z.object({
    id: text,
    expiry: date,
    mission: z.object({
        description: z.string().optional(),
        node: text,
        type: text,
        faction: z.string().optional(),
        reward: rawReward.optional(),
    }),
});
const rawEvent = z.object({
    id: text,
    expiry: date,
    description: z.string().optional(),
    node: z.string().optional(),
    rewards: z.array(rawReward).optional(),
});
const rawInvasion = z.object({
    id: text,
    node: text,
    desc: z.string(),
    completed: z.boolean().optional(),
    completion: z.number(),
    attacker: z.object({ reward: rawReward.optional() }).partial().optional(),
    defender: z.object({ reward: rawReward.optional() }).partial().optional(),
});

/** Requirements the app tracks for an activity, as roadmap objectives. */
export type ActivityId =
    | "sortie"
    | "archon-hunt"
    | "steel-path"
    | "circuit"
    | "void-storm"
    | "cetus"
    | "vallis"
    | "cambion"
    | "zariman"
    | "earth"
    | "duviri";

export const ACTIVITY_REQUIREMENTS: Record<ActivityId, { objectiveId: string; requirement: string } | null> = {
    sortie: { objectiveId: "quest-war-within", requirement: "The War Within" },
    "archon-hunt": { objectiveId: "quest-new-war", requirement: "The New War" },
    "steel-path": { objectiveId: "star-chart-complete", requirement: "every Star Chart node" },
    circuit: { objectiveId: "quest-duviri-paradox", requirement: "The Duviri Paradox" },
    "void-storm": { objectiveId: "quest-rising-tide", requirement: "a Railjack (Rising Tide)" },
    cetus: null,
    vallis: null,
    cambion: { objectiveId: "quest-heart-of-deimos", requirement: "Heart of Deimos" },
    zariman: { objectiveId: "quest-angels-zariman", requirement: "Angels of the Zariman" },
    earth: null,
    duviri: { objectiveId: "quest-duviri-paradox", requirement: "The Duviri Paradox" },
};

export interface ObjectiveAccessFact {
    status: "completed" | "actionable" | "blocked" | "dismissed";
    /** The objective's own completion state. */
    state: "met" | "unmet" | "unknown";
    masked: boolean;
}

export type ObjectiveFacts = Map<string, ObjectiveAccessFact>;

export function accessFor(activity: ActivityId, facts: ObjectiveFacts): ActivityAccess {
    const requirement = ACTIVITY_REQUIREMENTS[activity];
    if (!requirement) return { state: "untracked", label: "No requirement tracked", objectiveId: null };
    const fact = facts.get(requirement.objectiveId);
    const name = fact?.masked ? "a story quest (name hidden by your spoiler setting)" : requirement.requirement;
    if (fact?.status === "completed") return { state: "met", label: `Unlocked: ${requirement.requirement} done`, objectiveId: requirement.objectiveId };
    if (fact?.state === "unmet") return { state: "unmet", label: `Needs ${name}`, objectiveId: requirement.objectiveId };
    return { state: "unknown", label: `Needs ${name}; not confirmed yet`, objectiveId: requirement.objectiveId };
}

/** Node tags the source could not name (e.g. "TauNode124") are named from the game data reference. */
export function nodeName(node: string, solNodes: Map<string, SolNodeInfo>): string {
    if (!/^[A-Za-z]+Node\d+$/.test(node)) return node;
    const info = solNodes.get(node);
    return info ? (info.region ? `${info.name} (${info.region})` : info.name) : node;
}

function rewardStrings(reward: z.infer<typeof rawReward> | undefined): string[] {
    if (!reward) return [];
    const counted = (reward.countedItems ?? []).flatMap((entry) => {
        const parsed = countedItem.safeParse(entry);
        if (!parsed.success) return [];
        const count = parsed.data.count ?? 1;
        return [count > 1 ? `${count.toLocaleString("en-US")}× ${parsed.data.type}` : parsed.data.type];
    });
    const items = (reward.items ?? []).filter((entry): entry is string => typeof entry === "string" && entry.trim() !== "");
    const list = [...counted, ...items];
    if (list.length === 0 && reward.asString?.trim()) return [reward.asString.trim()];
    return list;
}

/** Faction names the source left as internal keys (e.g. "FC_TAU_SENTIENT") are made readable. */
export function factionName(value: string | undefined): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    if (!/^FC_[A-Z_]+$/.test(trimmed)) return trimmed;
    return trimmed
        .slice(3)
        .split("_")
        .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
        .join(" ");
}

function parseList<T>(value: unknown, schema: z.ZodType<T>): T[] | null {
    if (!Array.isArray(value)) return null;
    return value.flatMap((entry) => {
        const parsed = schema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
    });
}

function parseOne<T>(value: unknown, schema: z.ZodType<T>): T | null {
    const parsed = schema.safeParse(value);
    return parsed.success ? parsed.data : null;
}

interface CycleDefinition {
    key: string;
    location: string;
    activity: ActivityId;
    /** States in order with their lengths in milliseconds. */
    states: Array<[state: string, ms: number]>;
}

/** Cycle lengths, checked against the source on 2026-12-24 (Cetus day 100 min, Earth 4 h, Zariman 150 min, Duviri 2 h). */
export const CYCLES: Record<WorldCycleId, CycleDefinition> = {
    cetus: { key: "cetusCycle", location: "Plains of Eidolon", activity: "cetus", states: [["day", 100 * MINUTE], ["night", 50 * MINUTE]] },
    vallis: { key: "vallisCycle", location: "Orb Vallis", activity: "vallis", states: [["warm", 400_000], ["cold", 1_200_000]] },
    cambion: { key: "cambionCycle", location: "Cambion Drift", activity: "cambion", states: [["fass", 100 * MINUTE], ["vome", 50 * MINUTE]] },
    zariman: { key: "zarimanCycle", location: "Zariman", activity: "zariman", states: [["corpus", 150 * MINUTE], ["grineer", 150 * MINUTE]] },
    earth: { key: "earthCycle", location: "Earth", activity: "earth", states: [["day", 240 * MINUTE], ["night", 240 * MINUTE]] },
    duviri: {
        key: "duviriCycle",
        location: "Duviri",
        activity: "duviri",
        states: ["sorrow", "fear", "joy", "anger", "envy"].map((state) => [state, 120 * MINUTE] as [string, number]),
    },
};

/**
 * The cycle state at `now`. When the source is behind, the state is carried forward using the
 * known lengths (marked as projected) for up to MAX_PROJECTION_MS; after that it is unknown.
 */
export function projectCycle(
    definition: CycleDefinition,
    state: string,
    expiry: string,
    now: number
): { state: string; expiry: string; projected: boolean } | null {
    let end = Date.parse(expiry);
    if (end > now) return { state, expiry, projected: false };
    if (now - end > MAX_PROJECTION_MS) return null;
    let index = definition.states.findIndex(([name]) => name === state.toLowerCase());
    if (index < 0) return null;
    while (end <= now) {
        index = (index + 1) % definition.states.length;
        end += definition.states[index]![1];
    }
    return { state: definition.states[index]![0], expiry: new Date(end).toISOString(), projected: true };
}

export interface WorldStateData {
    sourceTimestamp: string | null;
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
    unavailable: string[];
}

export interface NormalizeContext {
    now: number;
    facts: ObjectiveFacts;
    solNodes: Map<string, SolNodeInfo>;
    /** Hides spoiler-gated activities, following the roadmap's spoiler setting. */
    archonHuntHidden: boolean;
}

const live = (expiry: string, now: number) => Date.parse(expiry) > now;

export function normalizeWorldState(raw: unknown, context: NormalizeContext): WorldStateData {
    const { now, facts, solNodes } = context;
    const doc = typeof raw === "object" && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
    const unavailable: string[] = [];
    const node = (value: string) => nodeName(value, solNodes);
    const missing = <T>(label: string, value: T | null): T | null => {
        if (value === null) unavailable.push(label);
        return value;
    };

    const timestamp = parseOne(doc["timestamp"], date);

    const fissureList = missing("Void Fissures", parseList(doc["fissures"], rawFissure)) ?? [];
    const fissures: Fissure[] = fissureList
        .filter((entry) => live(entry.expiry, now))
        .map((entry) => ({
            id: entry.id,
            node: node(entry.node),
            missionType: entry.missionType,
            enemy: entry.enemy ?? "Unknown",
            tier: entry.tier,
            tierNum: entry.tierNum,
            steelPath: entry.isHard === true,
            voidStorm: entry.isStorm === true,
            expiry: entry.expiry,
        }))
        .sort((a, b) => a.tierNum - b.tierNum || Date.parse(a.expiry) - Date.parse(b.expiry));

    const rawSortieValue = missing("Sortie", parseOne(doc["sortie"], rawSortie));
    const sortie: Sortie | null =
        rawSortieValue && live(rawSortieValue.expiry, now) && rawSortieValue.variants.length > 0
            ? {
                  boss: rawSortieValue.boss?.trim() || null,
                  faction: factionName(rawSortieValue.faction),
                  expiry: rawSortieValue.expiry,
                  missions: rawSortieValue.variants.map((variant) => ({
                      node: node(variant.node),
                      missionType: variant.missionType,
                      modifier: variant.modifier,
                      modifierDescription: variant.modifierDescription?.trim() || null,
                  })),
                  access: accessFor("sortie", facts),
              }
            : null;

    const rawArchon = missing("Archon Hunt", parseOne(doc["archonHunt"], rawArchonHunt));
    const archonHunt: ArchonHunt | null =
        rawArchon && live(rawArchon.expiry, now) && rawArchon.missions.length > 0
            ? {
                  hidden: context.archonHuntHidden,
                  boss: context.archonHuntHidden ? null : rawArchon.boss?.trim() || null,
                  expiry: rawArchon.expiry,
                  missions: context.archonHuntHidden
                      ? []
                      : rawArchon.missions.map((mission) => ({ node: node(mission.node), missionType: mission.type })),
                  access: accessFor("archon-hunt", facts),
              }
            : null;

    const rawWave = missing("Nightwave", parseOne(doc["nightwave"], rawNightwave));
    const nightwave: Nightwave | null = rawWave
        ? {
              season: rawWave.season ?? null,
              expiry: rawWave.expiry ?? null,
              challenges: (parseList(rawWave.activeChallenges, rawChallenge) ?? [])
                  .filter((challenge) => live(challenge.expiry, now))
                  .map(
                      (challenge): NightwaveChallenge => ({
                          id: challenge.id,
                          title: challenge.title,
                          description: challenge.desc,
                          reputation: challenge.reputation,
                          kind: challenge.isElite ? "elite" : challenge.isDaily ? "daily" : "weekly",
                          expiry: challenge.expiry,
                      })
                  )
                  .sort((a, b) => Date.parse(a.expiry) - Date.parse(b.expiry) || b.reputation - a.reputation),
          }
        : null;

    const rawTrader = missing("Baro Ki'Teer", parseOne(doc["voidTrader"], rawVoidTrader));
    const voidTrader: VoidTrader | null =
        rawTrader && live(rawTrader.expiry, now)
            ? {
                  character: rawTrader.character,
                  location: node(rawTrader.location),
                  activation: rawTrader.activation,
                  expiry: rawTrader.expiry,
                  active: Date.parse(rawTrader.activation) <= now,
                  inventory: (parseList(rawTrader.inventory, rawTraderItem) ?? []).map((entry) => ({
                      item: entry.item,
                      ducats: entry.ducats ?? null,
                      credits: entry.credits ?? null,
                  })),
              }
            : null;

    const rawSteel = missing("Steel Path Honors", parseOne(doc["steelPath"], rawSteelPath));
    let steelPath: SteelPathRotation | null = null;
    if (rawSteel && (!rawSteel.expiry || live(rawSteel.expiry, now))) {
        const current = parseOne(rawSteel.currentReward, rawSteelReward);
        const rotation = parseList(rawSteel.rotation, rawSteelReward) ?? [];
        const index = current ? rotation.findIndex((reward) => reward.name === current.name) : -1;
        const upcoming: SteelPathReward[] =
            index >= 0
                ? [1, 2, 3]
                      .map((step) => rotation[(index + step) % rotation.length]!)
                      .filter((reward) => reward.name !== current?.name)
                      .map((reward) => ({ name: reward.name, cost: reward.cost ?? null }))
                : [];
        steelPath = {
            current: current ? { name: current.name, cost: current.cost ?? null } : null,
            expiry: rawSteel.expiry ?? null,
            upcoming,
            access: accessFor("steel-path", facts),
        };
    }

    const cycles: WorldCycle[] = [];
    for (const [id, definition] of Object.entries(CYCLES) as Array<[WorldCycleId, CycleDefinition]>) {
        const value = parseOne(doc[definition.key], rawCycle);
        const projected = value ? projectCycle(definition, value.state, value.expiry, now) : null;
        if (!projected) {
            unavailable.push(`${definition.location} cycle`);
            continue;
        }
        cycles.push({ id, location: definition.location, ...projected, access: accessFor(definition.activity, facts) });
    }

    const rawDuviriValue = parseOne(doc["duviriCycle"], rawDuviri);
    const choices = (key: string) =>
        rawDuviriValue?.choices.find((entry) => entry.categoryKey === key || entry.category === key.replace("EXC_", "").toLowerCase())?.choices ?? [];
    const circuit: CircuitRewards | null =
        rawDuviriValue && rawDuviriValue.choices.length > 0
            ? { normal: choices("EXC_NORMAL"), steelPath: choices("EXC_HARD"), access: accessFor("circuit", facts) }
            : missing("The Circuit", null);

    const alerts: WorldAlert[] = (parseList(doc["alerts"], rawAlert) ?? [])
        .filter((entry) => live(entry.expiry, now))
        .map((entry) => {
            const rewards = rewardStrings(entry.mission.reward);
            const credits = entry.mission.reward?.credits;
            return {
                id: entry.id,
                title: entry.mission.description?.trim() || "Alert",
                node: node(entry.mission.node),
                missionType: entry.mission.type,
                faction: factionName(entry.mission.faction),
                rewards: credits && credits > 0 ? [...rewards, `${credits.toLocaleString("en-US")} credits`] : rewards,
                expiry: entry.expiry,
            };
        });

    const events: WorldEvent[] = (parseList(doc["events"], rawEvent) ?? [])
        .filter((entry) => live(entry.expiry, now))
        .map((entry) => ({
            id: entry.id,
            name: entry.description?.trim() || "Event",
            node: entry.node?.trim() ? node(entry.node.trim()) : null,
            rewards: [...new Set((entry.rewards ?? []).flatMap(rewardStrings))],
            expiry: entry.expiry,
        }));

    const invasions: Invasion[] = (parseList(doc["invasions"], rawInvasion) ?? [])
        .filter((entry) => entry.completed !== true)
        .map((entry) => ({
            id: entry.id,
            node: node(entry.node),
            description: entry.desc,
            attackerRewards: rewardStrings(entry.attacker?.reward),
            defenderRewards: rewardStrings(entry.defender?.reward),
            completion: Math.min(100, Math.max(0, Math.round(entry.completion * 10) / 10)),
        }));

    // Arbitrations are no longer in the public world state; the source reports a placeholder.
    const arbitration = doc["arbitration"] as { expired?: unknown } | undefined;
    if (!arbitration || arbitration.expired === true) unavailable.push("Arbitration");

    return {
        sourceTimestamp: timestamp,
        fissures,
        sortie,
        archonHunt,
        nightwave,
        voidTrader,
        steelPath,
        cycles,
        circuit,
        alerts,
        events,
        invasions,
        unavailable,
    };
}

const UNTRACKED: ActivityAccess = { state: "untracked", label: "No requirement tracked", objectiveId: null };

function tierSummary(fissures: Fissure[]): string {
    const counts = new Map<string, number>();
    for (const fissure of fissures) counts.set(fissure.tier, (counts.get(fissure.tier) ?? 0) + 1);
    return [...counts].map(([tier, count]) => `${tier} ${count}`).join(" · ");
}

/**
 * Activities worth knowing about now, in a fixed order: limited-time rewards first, then weekly,
 * daily and rotating content. Activities you are confirmed not to have unlocked are left out.
 */
export function buildHighlights(data: WorldStateData, now: number): WorldHighlight[] {
    const highlights: WorldHighlight[] = [];
    const open = (access: ActivityAccess) => access.state !== "unmet";

    for (const alert of data.alerts) {
        highlights.push({
            id: `alert:${alert.id}`,
            kind: "limited",
            title: alert.title,
            detail: `${alert.rewards.join(", ") || "Reward not listed"} · ${alert.missionType}, ${alert.node}`,
            expiry: alert.expiry,
            timing: "ends",
            access: UNTRACKED,
            section: "alerts",
        });
    }
    for (const event of data.events) {
        highlights.push({
            id: `event:${event.id}`,
            kind: "limited",
            title: event.name,
            detail: event.rewards.length > 0 ? `Rewards: ${event.rewards.slice(0, 3).join(", ")}` : "Limited-time event",
            expiry: event.expiry,
            timing: "ends",
            access: UNTRACKED,
            section: "alerts",
        });
    }
    const trader = data.voidTrader;
    if (trader && (trader.active || Date.parse(trader.activation) - now <= BARO_SOON_MS)) {
        highlights.push({
            id: "baro",
            kind: "limited",
            title: trader.active ? `${trader.character} is here` : `${trader.character} arrives soon`,
            detail: trader.active
                ? `At ${trader.location} with ${trader.inventory.length} offers for Ducats and credits.`
                : `Arrives at ${trader.location}.`,
            expiry: trader.active ? trader.expiry : trader.activation,
            timing: trader.active ? "ends" : "starts",
            access: UNTRACKED,
            section: "baro",
        });
    }
    if (data.archonHunt && !data.archonHunt.hidden && open(data.archonHunt.access)) {
        highlights.push({
            id: "archon-hunt",
            kind: "weekly",
            title: data.archonHunt.boss ? `Archon Hunt: ${data.archonHunt.boss}` : "Archon Hunt",
            detail: data.archonHunt.missions.map((mission) => mission.missionType).join(", "),
            expiry: data.archonHunt.expiry,
            timing: "ends",
            access: data.archonHunt.access,
            section: "archon-hunt",
        });
    }
    if (data.circuit && open(data.circuit.access) && data.circuit.normal.length > 0) {
        highlights.push({
            id: "circuit",
            kind: "weekly",
            title: `Circuit: ${data.circuit.normal.join(", ")}`,
            detail: data.circuit.steelPath.length > 0 ? `Steel Path Circuit: ${data.circuit.steelPath.join(", ")}` : "This week's Warframe choices",
            expiry: null,
            timing: "ends",
            access: data.circuit.access,
            section: "circuit",
        });
    }
    if (data.steelPath?.current && data.steelPath.access.state === "met") {
        const { name, cost } = data.steelPath.current;
        highlights.push({
            id: "steel-path-honors",
            kind: "weekly",
            title: `Teshin's offer: ${name}`,
            detail: cost !== null ? `${cost} Steel Essence this week.` : "This week's Steel Path Honors reward.",
            expiry: data.steelPath.expiry,
            timing: "ends",
            access: data.steelPath.access,
            section: "steel-path",
        });
    }
    if (data.sortie && open(data.sortie.access)) {
        highlights.push({
            id: "sortie",
            kind: "daily",
            title: data.sortie.boss ? `Sortie: ${data.sortie.boss}` : "Sortie",
            detail: data.sortie.missions.map((mission) => mission.missionType).join(", "),
            expiry: data.sortie.expiry,
            timing: "ends",
            access: data.sortie.access,
            section: "sortie",
        });
    }
    if (data.nightwave && data.nightwave.challenges.length > 0) {
        const first = data.nightwave.challenges[0]!;
        highlights.push({
            id: "nightwave",
            kind: "rotation",
            title: `Nightwave: ${data.nightwave.challenges.length} challenges`,
            detail: `Next to end: ${first.title} (${first.reputation.toLocaleString("en-US")} standing).`,
            expiry: first.expiry,
            timing: "ends",
            access: UNTRACKED,
            section: "nightwave",
        });
    }
    const steelAccess = data.steelPath?.access;
    const steelFissures = data.fissures.filter((fissure) => fissure.steelPath && !fissure.voidStorm);
    const normalFissures = data.fissures.filter((fissure) => !fissure.steelPath && !fissure.voidStorm);
    const showSteel = steelAccess?.state === "met" && steelFissures.length > 0;
    const shown = showSteel ? steelFissures : normalFissures;
    if (shown.length > 0) {
        highlights.push({
            id: "fissures",
            kind: "rotation",
            title: `${showSteel ? "Steel Path fissures" : "Void Fissures"}: ${shown.length} open`,
            detail: tierSummary(shown),
            expiry: null,
            timing: "ends",
            access: showSteel && steelAccess ? steelAccess : UNTRACKED,
            section: "fissures",
        });
    }
    return highlights;
}
