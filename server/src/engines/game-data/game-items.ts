import type { ItemFamily } from "@origin-companion/shared";
import { z } from "zod";

/** A row ready for the `game_items` table. */
export interface GameItemRow {
    uniqueName: string;
    name: string;
    nameLower: string;
    category: string;
    type: string | null;
    detail: string | null;
    description: string | null;
    masterable: boolean;
    masteryReq: number | null;
    maxLevelCap: number | null;
    tradable: boolean;
    isPrime: boolean;
    vaulted: boolean | null;
    excludeFromCodex: boolean;
    wikiUrl: string | null;
    releaseDate: string | null;
    sourceFile: string;
    data: string;
}

// Required identity fields; every other field tolerates a wrong type by becoming undefined.
const optionalString = z.string().optional().catch(undefined);
const optionalBoolean = z.boolean().optional().catch(undefined);
const optionalInt = z.number().int().optional().catch(undefined);

const wfcdItemSchema = z.looseObject({
    uniqueName: z.string().min(1),
    name: z.string().min(1),
    category: z.string().min(1),
    type: optionalString,
    description: optionalString,
    masterable: optionalBoolean,
    masteryReq: optionalInt,
    maxLevelCap: optionalInt,
    tradable: optionalBoolean,
    isPrime: optionalBoolean,
    vaulted: optionalBoolean,
    excludeFromCodex: optionalBoolean,
    wikiaUrl: optionalString,
    releaseDate: optionalString,
    fusionLimit: optionalInt,
    systemName: optionalString,
    parentUniqueNames: z.array(z.string()).optional().catch(undefined),
});

type WfcdItem = z.infer<typeof wfcdItemSchema>;

const VARIANT_PATTERN = /\/(Beginner|Intermediate|Expert)\//;

/** Short text that tells same-named entries apart (mod variants, components, nodes). */
function describeEntry(item: WfcdItem, names: Map<string, string>): string | null {
    if (item.category === "Mods") {
        const variant = VARIANT_PATTERN.exec(item.uniqueName)?.[1];
        const parts = [
            item.fusionLimit === undefined ? null : `Max rank ${item.fusionLimit}`,
            variant ? `${variant} variant` : null,
        ].filter((part): part is string => part !== null);
        return parts.length > 0 ? parts.join(" · ") : null;
    }
    if (item.category === "Node") {
        return item.systemName ? `${item.systemName} node` : null;
    }
    const parent = item.parentUniqueNames?.[0];
    if (item.category === "Components" && parent) {
        const parentName = names.get(parent);
        return parentName ? `For ${parentName}` : null;
    }
    return null;
}

export interface GameItemImport {
    rows: GameItemRow[];
    files: Array<{ file: string; items: number }>;
    skipped: number;
    duplicates: number;
}

/**
 * Validates WFCD entries and turns them into rows. Entries without an
 * identifier, name or category are skipped; duplicates keep the first file's
 * entry (files are given in priority order). Deterministic and pure.
 */
export function toGameItemRows(files: Array<{ file: string; items: unknown[] }>): GameItemImport {
    const accepted = new Map<string, { file: string; item: WfcdItem; entry: unknown }>();
    const summary: GameItemImport["files"] = [];
    let skipped = 0;
    let duplicates = 0;

    for (const { file, items } of files) {
        let count = 0;

        for (const entry of items) {
            const result = wfcdItemSchema.safeParse(entry);
            if (!result.success) {
                skipped += 1;
                continue;
            }
            if (accepted.has(result.data.uniqueName)) {
                duplicates += 1;
                continue;
            }
            accepted.set(result.data.uniqueName, { file, item: result.data, entry });
            count += 1;
        }

        summary.push({ file, items: count });
    }

    const names = new Map([...accepted].map(([uniqueName, { item }]) => [uniqueName, item.name]));
    const rows: GameItemRow[] = [];

    for (const { file, item, entry } of accepted.values()) {
        rows.push({
            uniqueName: item.uniqueName,
            name: item.name,
            nameLower: item.name.toLowerCase(),
            category: item.category,
            type: item.type ?? null,
            detail: describeEntry(item, names),
            description: item.description ?? null,
            masterable: item.masterable ?? false,
            masteryReq: item.masteryReq ?? null,
            maxLevelCap: item.maxLevelCap ?? null,
            tradable: item.tradable ?? false,
            isPrime: item.isPrime ?? false,
            vaulted: item.vaulted ?? null,
            excludeFromCodex: item.excludeFromCodex ?? false,
            wikiUrl: item.wikiaUrl && /^https:\/\//.test(item.wikiaUrl) ? item.wikiaUrl : null,
            releaseDate: item.releaseDate ?? null,
            sourceFile: file,
            data: JSON.stringify(entry),
        });
    }

    return { rows, files: summary, skipped, duplicates };
}

/** Profile item family from WFCD category and type (evidence: confirmed by metadata). */
export function familyFromMetadata(category: string, type: string | null): ItemFamily {
    switch (category) {
        case "Warframes":
            return type === "Necramech" ? "necramech" : "warframe";
        case "Archwing":
            return "archwing";
        case "Primary":
        case "Secondary":
        case "Melee":
        case "Arch-Gun":
        case "Arch-Melee":
            return "weapon";
        case "Sentinels":
        case "Pets":
            return "companion";
        default:
            return "other";
    }
}

/** Default rank cap when metadata does not state one. */
export const DEFAULT_MAX_RANK = 30;
