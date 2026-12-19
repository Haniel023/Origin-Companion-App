import { BodyTooLargeError, isTimeoutError, readBodyLimited } from "../../utils/http-body.js";

/**
 * WFCD warframe-items (MIT): community-maintained Warframe item data,
 * rebuilt on each game release. https://github.com/WFCD/warframe-items
 *
 * WFCD warframe-worldstate-data (MIT) adds reference tables the item data
 * lacks: node mission types and factions, and syndicate names.
 * https://github.com/WFCD/warframe-worldstate-data
 *
 * Files are downloaded from fixed hosts, pinned to the latest data commit
 * when the GitHub API answers, so every file comes from the same snapshot.
 */
export const WFCD_REPOSITORY = "WFCD/warframe-items";
export const WFCD_REFERENCE_REPOSITORY = "WFCD/warframe-worldstate-data";
const ITEMS_REPO = {
    commitsUrl: `https://api.github.com/repos/${WFCD_REPOSITORY}/commits?path=data/json&per_page=1`,
    rawBase: `https://raw.githubusercontent.com/${WFCD_REPOSITORY}`,
    folder: "data/json",
};
const REFERENCE_REPO = {
    commitsUrl: `https://api.github.com/repos/${WFCD_REFERENCE_REPOSITORY}/commits?path=data&per_page=1`,
    rawBase: `https://raw.githubusercontent.com/${WFCD_REFERENCE_REPOSITORY}`,
    folder: "data",
};
const USER_AGENT = "OriginCompanion/0.1 (personal Warframe companion)";

/** Files imported, in priority order: the first file wins for duplicate identifiers. */
export const WFCD_FILES = [
    "Warframes",
    "Archwing",
    "Primary",
    "Secondary",
    "Melee",
    "Arch-Gun",
    "Arch-Melee",
    "SentinelWeapons",
    "Sentinels",
    "Pets",
    "Mods",
    "Arcanes",
    "Resources",
    "Relics",
    "Quests",
    "Gear",
    "Node",
    "Components",
    "Misc",
] as const;

export type WfcdFile = (typeof WFCD_FILES)[number];

/** Reference tables from warframe-worldstate-data, each a JSON object keyed by tag. */
export const WFCD_REFERENCE_FILES = ["solNodes", "syndicatesData"] as const;
export type WfcdReferenceFile = (typeof WFCD_REFERENCE_FILES)[number];

export interface WfcdDataset {
    /** Commit SHA the files were read from, or "master" if it could not be resolved. */
    ref: string;
    /** Date of that commit, when known. */
    updatedAt: string | null;
    files: Array<{ file: WfcdFile; items: unknown[] }>;
    reference: {
        ref: string;
        updatedAt: string | null;
        files: Array<{ file: WfcdReferenceFile; data: Record<string, unknown> }>;
    };
}

export interface GameDataSource {
    fetchDataset(): Promise<WfcdDataset>;
}

export class GameDataSourceError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "GameDataSourceError";
    }
}

export interface WfcdItemsSourceOptions {
    fetch?: typeof fetch;
    timeoutMs?: number;
    maxFileBytes?: number;
    files?: readonly WfcdFile[];
    referenceFiles?: readonly WfcdReferenceFile[];
}

type Repo = typeof ITEMS_REPO;

export function createWfcdItemsSource(options: WfcdItemsSourceOptions = {}): GameDataSource {
    const fetchImpl = options.fetch ?? fetch;
    const timeoutMs = options.timeoutMs ?? 60_000;
    const maxFileBytes = options.maxFileBytes ?? 25 * 1024 * 1024;
    const files = options.files ?? WFCD_FILES;
    const referenceFiles = options.referenceFiles ?? WFCD_REFERENCE_FILES;

    async function get(url: string, accept: string): Promise<Response> {
        try {
            return await fetchImpl(url, {
                headers: { Accept: accept, "User-Agent": USER_AGENT },
                redirect: "error",
                signal: AbortSignal.timeout(timeoutMs),
            });
        } catch (error) {
            throw new GameDataSourceError(
                isTimeoutError(error) ? "The game data download timed out." : "The game data source could not be reached."
            );
        }
    }

    /** Latest commit touching the data folder; falls back to the branch when the API is unavailable. */
    async function resolveRef(repo: Repo): Promise<{ ref: string; updatedAt: string | null }> {
        try {
            const response = await get(repo.commitsUrl, "application/vnd.github+json");
            if (!response.ok) {
                await response.body?.cancel();
                return { ref: "master", updatedAt: null };
            }

            const body = JSON.parse(await readBodyLimited(response, 256 * 1024)) as unknown;
            const latest = Array.isArray(body) ? (body[0] as Record<string, unknown> | undefined) : undefined;
            const sha = latest?.["sha"];
            const commit = latest?.["commit"] as { committer?: { date?: unknown } } | undefined;
            const date = commit?.committer?.date;

            return typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha)
                ? { ref: sha, updatedAt: typeof date === "string" ? date : null }
                : { ref: "master", updatedAt: null };
        } catch {
            return { ref: "master", updatedAt: null };
        }
    }

    async function fetchJson(repo: Repo, ref: string, file: string): Promise<unknown> {
        const response = await get(`${repo.rawBase}/${ref}/${repo.folder}/${file}.json`, "application/json");

        if (!response.ok) {
            await response.body?.cancel();
            throw new GameDataSourceError(`Downloading ${file}.json failed with HTTP ${response.status}.`);
        }

        let text: string;
        try {
            text = await readBodyLimited(response, maxFileBytes);
        } catch (error) {
            if (error instanceof BodyTooLargeError) {
                throw new GameDataSourceError(`${file}.json is larger than expected.`);
            }
            throw new GameDataSourceError(`Downloading ${file}.json was interrupted.`);
        }

        try {
            return JSON.parse(text) as unknown;
        } catch {
            throw new GameDataSourceError(`${file}.json is not valid JSON.`);
        }
    }

    async function fetchFile(ref: string, file: WfcdFile): Promise<unknown[]> {
        const parsed = await fetchJson(ITEMS_REPO, ref, file);
        if (!Array.isArray(parsed)) {
            throw new GameDataSourceError(`${file}.json does not contain a list of items.`);
        }
        return parsed;
    }

    async function fetchReference(ref: string, file: WfcdReferenceFile): Promise<Record<string, unknown>> {
        const parsed = await fetchJson(REFERENCE_REPO, ref, file);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
            throw new GameDataSourceError(`${file}.json does not contain a lookup table.`);
        }
        return parsed as Record<string, unknown>;
    }

    return {
        async fetchDataset() {
            const { ref, updatedAt } = await resolveRef(ITEMS_REPO);
            const result: WfcdDataset["files"] = [];

            // Sequential: gentle on the host and bounded memory.
            for (const file of files) {
                result.push({ file, items: await fetchFile(ref, file) });
            }

            const reference: WfcdDataset["reference"] = { ref: "master", updatedAt: null, files: [] };
            if (referenceFiles.length > 0) {
                Object.assign(reference, await resolveRef(REFERENCE_REPO));
                for (const file of referenceFiles) {
                    reference.files.push({ file, data: await fetchReference(reference.ref, file) });
                }
            }

            return { ref, updatedAt, files: result, reference };
        },
    };
}
