import { BodyTooLargeError, isTimeoutError, readBodyLimited } from "../../utils/http-body.js";

/**
 * WarframeStat.us (WFCD, MIT): the game's public world state, parsed into readable JSON by the
 * community. One request returns every section. Checked 2026-12-24: HTTP 200, about 180 KB,
 * `Cache-Control: max-age=120` behind Cloudflare. https://docs.warframestat.us
 */
export const WORLD_STATE_HOST = "https://api.warframestat.us";
export const WORLD_STATE_URL = `${WORLD_STATE_HOST}/pc/?language=en`;
const USER_AGENT = "OriginCompanion/0.1 (personal Warframe companion; read-only)";
const MAX_BYTES = 3 * 1024 * 1024;
const DEFAULT_BACKOFF_SECONDS = 120;

export class WorldStateUpstreamError extends Error {
    readonly status: number | null;
    /** Set when the source asked to wait (HTTP 429). */
    readonly retryAfterSeconds: number | null;

    constructor(message: string, status: number | null = null, retryAfterSeconds: number | null = null) {
        super(message);
        this.name = "WorldStateUpstreamError";
        this.status = status;
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

export interface WorldStateSource {
    /** The parsed JSON document; callers validate each section. */
    fetchWorldState(): Promise<unknown>;
}

export interface WorldStateSourceOptions {
    fetch?: typeof fetch;
    timeoutMs?: number;
}

function retryAfter(header: string | null): number {
    const seconds = Number(header);
    return Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 3600) : DEFAULT_BACKOFF_SECONDS;
}

export function createWorldStateSource(options: WorldStateSourceOptions = {}): WorldStateSource {
    const fetchImpl = options.fetch ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15_000;

    return {
        async fetchWorldState() {
            let response: Response;
            try {
                response = await fetchImpl(WORLD_STATE_URL, {
                    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
                    signal: AbortSignal.timeout(timeoutMs),
                });
            } catch (error) {
                throw new WorldStateUpstreamError(
                    isTimeoutError(error) ? "The world state service did not answer in time." : "The world state service could not be reached."
                );
            }

            if (response.status === 429) {
                await response.body?.cancel();
                throw new WorldStateUpstreamError(
                    "The world state service asked to slow down.",
                    429,
                    retryAfter(response.headers.get("retry-after"))
                );
            }
            if (!response.ok) {
                await response.body?.cancel();
                throw new WorldStateUpstreamError(`The world state service answered with HTTP ${response.status}.`, response.status);
            }

            try {
                return JSON.parse(await readBodyLimited(response, MAX_BYTES)) as unknown;
            } catch (error) {
                if (error instanceof BodyTooLargeError) throw new WorldStateUpstreamError("The world state response was too large.");
                throw new WorldStateUpstreamError("The world state response was not JSON.");
            }
        },
    };
}
