/**
 * Reference tables from WFCD warframe-worldstate-data, read leniently:
 * malformed entries are skipped rather than failing the whole table.
 */

export interface SolNodeInfo {
    name: string;
    /** Planet or region in parentheses, e.g. "Europa" or "Earth Proxima". */
    region: string | null;
    missionType: string | null;
    faction: string | null;
}

export interface GameReference {
    solNodes: Map<string, SolNodeInfo>;
    syndicates: Map<string, string>;
}

export const EMPTY_REFERENCE: GameReference = { solNodes: new Map(), syndicates: new Map() };

const NAME_WITH_REGION = /^(.*\S)\s*\(([^()]+)\)$/;

function text(value: unknown): string | null {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function entries(data: unknown): Array<[string, Record<string, unknown>]> {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
        return [];
    }
    return Object.entries(data).filter(
        (entry): entry is [string, Record<string, unknown>] =>
            typeof entry[1] === "object" && entry[1] !== null && !Array.isArray(entry[1])
    );
}

/** `solNodes.json`: tag → "Name (Region)", enemy faction and mission type. */
export function parseSolNodes(data: unknown): Map<string, SolNodeInfo> {
    const nodes = new Map<string, SolNodeInfo>();

    for (const [tag, entry] of entries(data)) {
        const value = text(entry["value"]);
        // Placeholder entries repeat the tag as their name; they add nothing.
        if (!value || value === tag) continue;

        const match = NAME_WITH_REGION.exec(value);
        nodes.set(tag, {
            name: match ? match[1]! : value,
            region: match ? match[2]! : null,
            missionType: text(entry["type"]),
            faction: text(entry["enemy"]),
        });
    }

    return nodes;
}

/** `syndicatesData.json`: tag → display name. */
export function parseSyndicateNames(data: unknown): Map<string, string> {
    const names = new Map<string, string>();
    for (const [tag, entry] of entries(data)) {
        const name = text(entry["name"]);
        if (name) names.set(tag, name);
    }
    return names;
}
