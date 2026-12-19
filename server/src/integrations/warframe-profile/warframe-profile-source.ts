import { ACCOUNT_ID_PATTERN } from "./account-id.js";
import { parseProfileDocument, ProfileDocumentError, type RawProfile } from "./profile-document.js";
import { ProfileSourceError, type ProfileSource } from "./profile-source.js";

/**
 * Warframe's public profile viewing endpoint (PC / cross-save accounts).
 *
 * Undocumented by Digital Extremes; the URL and behaviour come from community
 * tools and may change. Community reports say that frequent requests,
 * especially with wrong account IDs, can get the caller's IP temporarily
 * blocked from logging in to the game, so callers must go through the request
 * guard and the sync cooldown. The host is fixed and redirects are refused.
 */
export const PROFILE_ENDPOINT = "https://api.warframe.com/cdn/getProfileViewingData.php";

const USER_AGENT = "OriginCompanion/0.1 (personal Warframe companion)";

export interface WarframeProfileSourceOptions {
    fetch?: typeof fetch;
    /** Per-attempt timeout. */
    timeoutMs?: number;
    /** Largest accepted response body. */
    maxBytes?: number;
    /** Delay before each retry of a transient failure; its length is the retry count. */
    retryDelaysMs?: number[];
    sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Reads a response body as text, refusing anything larger than `maxBytes`. */
async function readBodyLimited(response: Response, maxBytes: number): Promise<string> {
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) {
        await response.body?.cancel();
        throw new ProfileSourceError("too_large", "The profile response is too large.");
    }

    if (!response.body) {
        return "";
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    for (;;) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }

        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel();
            throw new ProfileSourceError("too_large", "The profile response is too large.");
        }
        chunks.push(value);
    }

    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return new TextDecoder("utf-8").decode(bytes);
}

function isTimeout(error: unknown): boolean {
    return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export function createWarframeProfileSource(
    options: WarframeProfileSourceOptions = {}
): ProfileSource {
    const fetchImpl = options.fetch ?? fetch;
    const timeoutMs = options.timeoutMs ?? 15_000;
    const maxBytes = options.maxBytes ?? 10 * 1024 * 1024;
    const retryDelaysMs = options.retryDelaysMs ?? [2_000];
    const sleep = options.sleep ?? defaultSleep;

    async function attempt(accountId: string): Promise<RawProfile> {
        const url = new URL(PROFILE_ENDPOINT);
        url.searchParams.set("playerId", accountId);

        let response: Response;

        try {
            response = await fetchImpl(url, {
                method: "GET",
                headers: { Accept: "application/json", "User-Agent": USER_AGENT },
                redirect: "error",
                signal: AbortSignal.timeout(timeoutMs),
            });
        } catch (error) {
            if (isTimeout(error)) {
                throw new ProfileSourceError("timeout", "Warframe's profile service did not respond in time.", true);
            }
            throw new ProfileSourceError("unavailable", "Warframe's profile service could not be reached.", true);
        }

        if (response.status === 409) {
            // Community observation: 409 with a message means the account was not
            // found; an empty 409 means requests are being limited.
            const body = (await readBodyLimited(response, 64 * 1024).catch(() => "")).trim();
            throw body
                ? new ProfileSourceError("not_found", "No public profile was found for that account ID.")
                : new ProfileSourceError("throttled", "Warframe's profile service is limiting requests.");
        }

        if (response.status === 403 || response.status === 429) {
            await response.body?.cancel();
            throw new ProfileSourceError("throttled", "Warframe's profile service is limiting requests.");
        }

        if (!response.ok) {
            await response.body?.cancel();
            throw new ProfileSourceError(
                "unavailable",
                `Warframe's profile service answered with HTTP ${response.status}.`,
                response.status >= 500
            );
        }

        const text = await readBodyLimited(response, maxBytes);

        try {
            return parseProfileDocument(text);
        } catch (error) {
            if (error instanceof ProfileDocumentError) {
                throw new ProfileSourceError(
                    "invalid_response",
                    "Warframe's profile service returned data that could not be read."
                );
            }
            throw error;
        }
    }

    return {
        async fetchProfile(accountId) {
            if (!ACCOUNT_ID_PATTERN.test(accountId)) {
                // Never send a malformed ID upstream.
                throw new TypeError("fetchProfile expects a validated, lowercase account ID");
            }

            for (let retry = 0; ; retry += 1) {
                try {
                    return await attempt(accountId);
                } catch (error) {
                    const delay = retryDelaysMs[retry];
                    if (!(error instanceof ProfileSourceError) || !error.retryable || delay === undefined) {
                        throw error;
                    }
                    await sleep(delay);
                }
            }
        },
    };
}
