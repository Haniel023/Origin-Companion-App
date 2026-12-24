import type { WorldStateView } from "@origin-companion/shared";
import { z } from "zod";

import { buildHighlights, normalizeWorldState, SOURCE_STALE_AFTER_MS, type ObjectiveFacts } from "../engines/world-state/world-state-engine.js";
import { WORLD_STATE_HOST, WorldStateUpstreamError, type WorldStateSource } from "../integrations/warframestat/world-state-source.js";
import type { AppSettingRepository } from "../repositories/app-setting.repository.js";
import { tooManyRequests } from "../utils/http-error.js";
import type { GameDataService } from "./game-data.service.js";
import type { PlannerService } from "./planner.service.js";

export const WORLD_STATE_ATTRIBUTION =
    "World state from WarframeStat.us by the Warframe Community Developers (WFCD), parsed from the game's public data. Origin Companion is not affiliated with Digital Extremes or WFCD.";
/** A stored copy younger than this is served without asking the source again. */
export const WORLD_STATE_TTL_MS = 2 * 60_000;
/** Minimum time between two requests to the source, automatic or manual. */
export const WORLD_STATE_MIN_INTERVAL_MS = 60_000;
const STORE_KEY = "worldstate.snapshot";
const storedSchema = z.object({ fetchedAt: z.string(), raw: z.unknown() });

interface Snapshot {
    fetchedAt: Date;
    raw: unknown;
}

export interface WorldStateServiceDeps {
    source: WorldStateSource;
    settings: AppSettingRepository;
    planner: Pick<PlannerService, "getRoadmap">;
    gameData: Pick<GameDataService, "reference">;
    now?: () => Date;
}

export interface WorldStateService {
    /** The current world state; asks the source when the stored copy is older than two minutes. */
    getView(): Promise<WorldStateView>;
    /** Asks the source now, at most once a minute. */
    refresh(): Promise<WorldStateView>;
}

function looksLikeWorldState(value: unknown): boolean {
    return typeof value === "object" && value !== null && !Array.isArray(value) && "timestamp" in value;
}

export function createWorldStateService(deps: WorldStateServiceDeps): WorldStateService {
    const { source, settings, planner, gameData } = deps;
    const now = deps.now ?? (() => new Date());

    let snapshot: Snapshot | null = null;
    let loaded = false;
    let lastAttemptAt: Date | null = null;
    let lastError: string | null = null;
    let backoffUntil: Date | null = null;
    let inFlight: Promise<void> | null = null;

    async function load(): Promise<Snapshot | null> {
        if (!loaded) {
            loaded = true;
            const stored = await settings.get(STORE_KEY, storedSchema);
            if (stored && !Number.isNaN(Date.parse(stored.fetchedAt))) snapshot = { fetchedAt: new Date(stored.fetchedAt), raw: stored.raw };
        }
        return snapshot;
    }

    /** One request at a time; failures keep the last good copy and are reported in the view. */
    function update(): Promise<void> {
        inFlight ??= (async () => {
            lastAttemptAt = now();
            try {
                const raw = await source.fetchWorldState();
                if (!looksLikeWorldState(raw)) throw new WorldStateUpstreamError("The world state response had an unexpected format.");
                snapshot = { fetchedAt: now(), raw };
                lastError = null;
                backoffUntil = null;
                await settings.set(STORE_KEY, { fetchedAt: snapshot.fetchedAt.toISOString(), raw });
            } catch (error) {
                lastError = error instanceof WorldStateUpstreamError ? error.message : "The world state could not be updated.";
                if (error instanceof WorldStateUpstreamError && error.retryAfterSeconds !== null) {
                    backoffUntil = new Date(now().getTime() + error.retryAfterSeconds * 1000);
                }
            }
        })().finally(() => {
            inFlight = null;
        });
        return inFlight;
    }

    const waitingUntil = (): Date | null => {
        const times = [lastAttemptAt && new Date(lastAttemptAt.getTime() + WORLD_STATE_MIN_INTERVAL_MS), backoffUntil].filter(
            (value): value is Date => value instanceof Date && value.getTime() > now().getTime()
        );
        return times.length > 0 ? new Date(Math.max(...times.map((value) => value.getTime()))) : null;
    };

    async function objectiveFacts(): Promise<{ facts: ObjectiveFacts; archonHidden: boolean }> {
        try {
            const roadmap = await planner.getRoadmap();
            const facts: ObjectiveFacts = new Map(
                roadmap.objectives.map((objective) => [
                    objective.id,
                    { status: objective.status, state: objective.completion.state, masked: objective.masked },
                ])
            );
            return { facts, archonHidden: roadmap.objectives.find((objective) => objective.id === "archon-hunts")?.masked ?? false };
        } catch {
            // Without the roadmap every requirement is shown as unconfirmed.
            return { facts: new Map(), archonHidden: false };
        }
    }

    async function view(): Promise<WorldStateView> {
        const current = await load();
        const at = now().getTime();
        const [{ facts, archonHidden }, reference] = await Promise.all([objectiveFacts(), gameData.reference()]);
        const data = current
            ? normalizeWorldState(current.raw, { now: at, facts, solNodes: reference.solNodes, archonHuntHidden: archonHidden })
            : null;
        const sourceAge = data?.sourceTimestamp ? at - Date.parse(data.sourceTimestamp) : null;
        const waiting = waitingUntil();

        return {
            available: data !== null,
            platform: "pc",
            fetchedAt: current?.fetchedAt.toISOString() ?? null,
            sourceTimestamp: data?.sourceTimestamp ?? null,
            stale: data !== null && (lastError !== null || sourceAge === null || sourceAge > SOURCE_STALE_AFTER_MS),
            lastError,
            nextRefreshAllowedAt: waiting?.toISOString() ?? null,
            attribution: WORLD_STATE_ATTRIBUTION,
            sourceUrl: WORLD_STATE_HOST.replace("api.", "docs."),
            highlights: data ? buildHighlights(data, at) : [],
            fissures: data?.fissures ?? [],
            sortie: data?.sortie ?? null,
            archonHunt: data?.archonHunt ?? null,
            nightwave: data?.nightwave ?? null,
            voidTrader: data?.voidTrader ?? null,
            steelPath: data?.steelPath ?? null,
            cycles: data?.cycles ?? [],
            circuit: data?.circuit ?? null,
            alerts: data?.alerts ?? [],
            events: data?.events ?? [],
            invasions: data?.invasions ?? [],
            unavailable: data?.unavailable ?? [],
        };
    }

    return {
        async getView() {
            const current = await load();
            const fresh = current !== null && now().getTime() - current.fetchedAt.getTime() < WORLD_STATE_TTL_MS;
            if (inFlight) await inFlight;
            else if (!fresh && waitingUntil() === null) await update();
            return view();
        },

        async refresh() {
            await load();
            if (inFlight) {
                await inFlight;
                return view();
            }
            const waiting = waitingUntil();
            if (waiting) {
                throw tooManyRequests(
                    "The world state was checked moments ago. Try again shortly.",
                    Math.ceil((waiting.getTime() - now().getTime()) / 1000)
                );
            }
            await update();
            return view();
        },
    };
}
