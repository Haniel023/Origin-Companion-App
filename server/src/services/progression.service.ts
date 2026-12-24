import type {
    ManualItemStatus,
    ManualNodeStatus,
    ManualProgressEntry,
    ManualProgressKind,
    ManualProgressUpdate,
    MasteryView,
    NormalizedProfile,
    ProgressionSources,
    QuestLogView,
    QuestStatus,
    StarChartView,
} from "@origin-companion/shared";

import { OBJECTIVE_CATALOG } from "../engines/planner/catalog.js";
import { isGeneratedObjectiveId } from "../engines/planner/planner.js";
import { buildMasteryView } from "../engines/progression/mastery.js";
import { buildQuestLog } from "../engines/progression/quests.js";
import { buildStarChartView } from "../engines/progression/star-chart.js";
import type { ManualProgressRepository, ManualProgressRow } from "../repositories/manual-progress.repository.js";
import { HttpError, notFound } from "../utils/http-error.js";
import type { AccountService } from "./account.service.js";
import type { GameDataService } from "./game-data.service.js";

/** Statuses each kind of manual entry accepts. */
export const MANUAL_STATUSES = {
    item: ["mastered", "not-mastered"],
    node: ["complete", "incomplete"],
    "node-steel-path": ["complete", "incomplete"],
    quest: ["not-started", "in-progress", "complete"],
    objective: ["complete", "dismissed"],
} as const satisfies Record<ManualProgressKind, readonly [string, ...string[]]>;

export interface ProgressionServiceDeps {
    account: Pick<AccountService, "getProfileView">;
    gameData: Pick<GameDataService, "fetchedAt" | "listCategory" | "listMasterable" | "reference" | "lookup">;
    manual: ManualProgressRepository;
}

export interface ProgressionSnapshot {
    sources: ProgressionSources;
    profile: NormalizedProfile | null;
    mastery: MasteryView;
    starChart: StarChartView;
    quests: QuestLogView;
}

export interface ProgressionService {
    /** Every view from one profile load, for the planner. */
    getSnapshot(): Promise<ProgressionSnapshot>;
    getMastery(): Promise<MasteryView>;
    getStarChart(): Promise<StarChartView>;
    getQuests(): Promise<QuestLogView>;
    listManual(): Promise<ManualProgressEntry[]>;
    /** Sets or clears one manual entry; returns the stored entry, or null when cleared. */
    setManual(update: ManualProgressUpdate): Promise<ManualProgressEntry | null>;
    clearManual(): Promise<{ removed: number }>;
}

function toEntry(row: ManualProgressRow): ManualProgressEntry {
    return { kind: row.kind as ManualProgressKind, key: row.key, status: row.status, updatedAt: row.updatedAt.toISOString() };
}

function byKey<T extends string>(rows: ManualProgressRow[], kind: ManualProgressKind): Map<string, T> {
    return new Map(rows.filter((row) => row.kind === kind).map((row) => [row.key, row.status as T]));
}

export function createProgressionService(deps: ProgressionServiceDeps): ProgressionService {
    const { account, gameData, manual } = deps;

    async function loadProfile(): Promise<{ profile: NormalizedProfile; confirmedAt: string } | null> {
        try {
            const view = await account.getProfileView();
            return { profile: view.profile, confirmedAt: view.snapshot.lastConfirmedAt };
        } catch (error) {
            if (error instanceof HttpError && error.status === 404) return null;
            throw error;
        }
    }

    async function load(): Promise<{ sources: ProgressionSources; profile: NormalizedProfile | null }> {
        const [profile, fetchedAt] = await Promise.all([loadProfile(), gameData.fetchedAt()]);
        return {
            profile: profile?.profile ?? null,
            sources: {
                profileConnected: profile !== null,
                profileConfirmedAt: profile?.confirmedAt ?? null,
                gameDataAvailable: fetchedAt !== null,
                gameDataFetchedAt: fetchedAt,
            },
        };
    }

    /** The entry a manual key must name, so typos and stale keys are refused. */
    async function assertKnown(kind: ManualProgressKind, key: string): Promise<void> {
        if (kind === "objective") {
            if (!OBJECTIVE_CATALOG.some((entry) => entry.id === key) && !isGeneratedObjectiveId(key)) {
                throw notFound("That objective is not in the planner.");
            }
            return;
        }
        const { metadata } = await gameData.lookup([key]);
        const item = metadata.get(key);
        const valid =
            item !== undefined &&
            (kind === "item"
                ? item.masterable
                : kind === "quest"
                  ? item.category === "Quests"
                  : item.category === "Node");
        if (!valid) {
            throw notFound("That entry is not in the local game data.");
        }
    }

    type Base = Awaited<ReturnType<typeof load>>;

    async function mastery({ sources, profile }: Base): Promise<MasteryView> {
        const [masterable, rows] = await Promise.all([gameData.listMasterable(), manual.list(["item"])]);
        return buildMasteryView({ sources, masterable, profile, manual: byKey<ManualItemStatus>(rows, "item") });
    }

    async function starChart({ sources, profile }: Base): Promise<StarChartView> {
        const [nodes, reference, rows] = await Promise.all([
            gameData.listCategory("Node"),
            gameData.reference(),
            manual.list(["node", "node-steel-path"]),
        ]);
        return buildStarChartView({
            sources,
            nodes,
            solNodes: reference.solNodes,
            profile,
            manualNormal: byKey<ManualNodeStatus>(rows, "node"),
            manualSteelPath: byKey<ManualNodeStatus>(rows, "node-steel-path"),
        });
    }

    async function questLog({ sources }: Base): Promise<QuestLogView> {
        const [quests, rows] = await Promise.all([gameData.listCategory("Quests"), manual.list(["quest"])]);
        const entries = new Map(
            rows.map((row) => [row.key, { status: row.status as QuestStatus, updatedAt: row.updatedAt.toISOString() }])
        );
        return buildQuestLog(sources, quests, entries);
    }

    return {
        async getSnapshot() {
            const base = await load();
            const [masteryView, starChartView, quests] = await Promise.all([mastery(base), starChart(base), questLog(base)]);
            return { ...base, mastery: masteryView, starChart: starChartView, quests };
        },

        getMastery: async () => mastery(await load()),
        getStarChart: async () => starChart(await load()),
        getQuests: async () => questLog(await load()),

        async listManual() {
            return (await manual.list()).map(toEntry);
        },

        async setManual({ kind, key, status }) {
            if (status === null) {
                await manual.remove(kind, key);
                return null;
            }
            await assertKnown(kind, key);
            return toEntry(await manual.set(kind, key, status));
        },

        async clearManual() {
            return { removed: await manual.clear() };
        },
    };
}
