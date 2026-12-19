import type {
    JunctionRecord,
    ManualNodeStatus,
    NodeProgress,
    NormalizedProfile,
    OtherMissionGroup,
    ProgressionSources,
    StarChartNode,
    StarChartRegion,
    StarChartView,
} from "@origin-companion/shared";

import type { SolNodeInfo } from "../game-data/reference.js";

/** Junctions on the Star Chart, per the Warframe Wiki (Mastery Rank page, checked 2026-12-19). */
export const KNOWN_JUNCTIONS = 13;
/** Profile tier believed to mark Steel Path records (community observation, unverified). */
export const STEEL_PATH_TIER = 1;

const JUNCTION_TAG = /Junction$/;
const JUNCTION_ROUTE = /^([A-Z][a-z]+)To([A-Z][a-z]+)Junction$/;
const OTHER_GROUPS: Array<[RegExp, string]> = [
    [/^CrewBattleNode/, "Railjack"],
    [/^ClanNode/, "Dark Sectors"],
    [/^EventNode/, "Events"],
    [/^PvpNode/, "Conclave"],
];

/** Node fields read from the stored game data. */
export interface NodeRow {
    uniqueName: string;
    name: string;
    masteryReq: number | null;
    /** Stored JSON of the source record. */
    data: string;
}

export interface StarChartInput {
    sources: ProgressionSources;
    nodes: NodeRow[];
    solNodes: Map<string, SolNodeInfo>;
    profile: NormalizedProfile | null;
    manualNormal: Map<string, ManualNodeStatus>;
    manualSteelPath: Map<string, ManualNodeStatus>;
}

export function junctionLabel(tag: string): string {
    const route = JUNCTION_ROUTE.exec(tag);
    return route ? `${route[1]} → ${route[2]}` : tag.replace(JUNCTION_TAG, " junction").trim();
}

function readNodeData(data: string): { system: string | null; systemIndex: number; enemyLevel: string | null } {
    let parsed: Record<string, unknown> = {};
    try {
        const value = JSON.parse(data) as unknown;
        if (typeof value === "object" && value !== null) parsed = value as Record<string, unknown>;
    } catch {
        // Fall through with empty data.
    }
    const num = (key: string) => (typeof parsed[key] === "number" ? (parsed[key] as number) : null);
    const min = num("minEnemyLevel");
    const max = num("maxEnemyLevel");
    return {
        system: typeof parsed["systemName"] === "string" ? parsed["systemName"] : null,
        systemIndex: num("systemIndex") ?? Number.MAX_SAFE_INTEGER,
        enemyLevel: min !== null && max !== null ? `${min}–${max}` : null,
    };
}

function progress(completes: number | undefined, manual: ManualNodeStatus | undefined): NodeProgress {
    const recorded = completes ?? null;
    if (manual) {
        return { status: manual === "complete" ? "complete" : "not-recorded", completes: recorded, evidence: "manual", manual };
    }
    if (recorded !== null && recorded > 0) {
        return { status: "complete", completes: recorded, evidence: "confirmed", manual: null };
    }
    return { status: "not-recorded", completes: recorded, evidence: "unknown", manual: null };
}

export function buildStarChartView(input: StarChartInput): StarChartView {
    const { sources, nodes, solNodes, profile, manualNormal, manualSteelPath } = input;
    const base = new Map<string, number>();
    const steelPath = new Map<string, number>();
    const unexpectedTiers = new Set<number>();

    if (profile?.missions.available) {
        for (const entry of profile.missions.entries) {
            const completes = entry.completes ?? 0;
            if (entry.tier === null) base.set(entry.tag, completes);
            else if (entry.tier === STEEL_PATH_TIER) steelPath.set(entry.tag, completes);
            else unexpectedTiers.add(entry.tier);
        }
    }

    const regions = new Map<string, { index: number; nodes: StarChartNode[] }>();
    const nodeTags = new Set<string>();

    for (const row of nodes) {
        const { system, systemIndex, enemyLevel } = readNodeData(row.data);
        const reference = solNodes.get(row.uniqueName);
        const name = system ?? reference?.region ?? "Unknown region";
        const region = regions.get(name) ?? { index: systemIndex, nodes: [] };
        region.index = Math.min(region.index, systemIndex);
        nodeTags.add(row.uniqueName);

        region.nodes.push({
            tag: row.uniqueName,
            name: row.name,
            missionType: reference?.missionType ?? null,
            faction: reference?.faction ?? null,
            enemyLevel,
            masteryReq: row.masteryReq,
            normal: progress(base.get(row.uniqueName), manualNormal.get(row.uniqueName)),
            steelPath: progress(steelPath.get(row.uniqueName), manualSteelPath.get(row.uniqueName)),
        });
        regions.set(name, region);
    }

    const regionList: StarChartRegion[] = [...regions]
        .sort(([nameA, a], [nameB, b]) => a.index - b.index || nameA.localeCompare(nameB))
        .map(([name, region]) => {
            const sorted = region.nodes.sort((a, b) => a.name.localeCompare(b.name));
            return {
                name,
                nodes: sorted,
                normal: { complete: sorted.filter((node) => node.normal.status === "complete").length, total: sorted.length },
                steelPath: {
                    complete: sorted.filter((node) => node.steelPath.status === "complete").length,
                    total: sorted.length,
                },
            };
        });

    const junctions = (records: Map<string, number>): JunctionRecord[] =>
        [...records]
            .filter(([tag, completes]) => JUNCTION_TAG.test(tag) && completes > 0)
            .map(([tag]) => ({ tag, label: junctionLabel(tag) }))
            .sort((a, b) => a.label.localeCompare(b.label));

    const other = new Map<string, number>();
    let unmappedTags = 0;
    const recorded = new Map(base);
    for (const [tag, completes] of steelPath) recorded.set(tag, Math.max(recorded.get(tag) ?? 0, completes));

    for (const [tag, completes] of recorded) {
        if (nodeTags.has(tag) || JUNCTION_TAG.test(tag)) continue;
        const group = OTHER_GROUPS.find(([pattern]) => pattern.test(tag))?.[1] ?? (solNodes.has(tag) ? "Other locations" : null);
        if (group === null) {
            unmappedTags += 1;
        } else if (completes > 0) {
            other.set(group, (other.get(group) ?? 0) + 1);
        }
    }

    const otherMissions: OtherMissionGroup[] = [...other]
        .map(([label, completed]) => ({ label, completed }))
        .sort((a, b) => b.completed - a.completed || a.label.localeCompare(b.label));

    return {
        sources,
        regions: regionList,
        totals: {
            nodes: regionList.reduce((sum, region) => sum + region.normal.total, 0),
            normal: regionList.reduce((sum, region) => sum + region.normal.complete, 0),
            steelPath: regionList.reduce((sum, region) => sum + region.steelPath.complete, 0),
        },
        junctions: { normal: junctions(base), steelPath: junctions(steelPath), knownTotal: KNOWN_JUNCTIONS },
        otherMissions,
        unmappedTags,
        unexpectedTiers: [...unexpectedTiers].sort((a, b) => a - b),
    };
}
