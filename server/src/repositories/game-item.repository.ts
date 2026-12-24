import { db, type DatabaseClient } from "../config/database.js";
import type { GameItemRow } from "../engines/game-data/game-items.js";
import type { GameItem } from "../generated/prisma/client.js";

export type { GameItem };

export type GameItemSummaryRow = Omit<GameItem, "data" | "description" | "nameLower" | "sourceFile">;

const SUMMARY_SELECT = {
    uniqueName: true,
    name: true,
    category: true,
    type: true,
    detail: true,
    masterable: true,
    masteryReq: true,
    maxLevelCap: true,
    tradable: true,
    isPrime: true,
    vaulted: true,
    excludeFromCodex: true,
    wikiUrl: true,
    releaseDate: true,
} as const;

const INSERT_CHUNK = 500;
/** SQLite caps bound variables per statement; stay well below it. */
const LOOKUP_CHUNK = 400;

export interface SearchOptions {
    query: string;
    category: string | null;
    limit: number;
    offset: number;
}

export interface GameReferenceRow {
    key: string;
    /** JSON text. */
    data: string;
}

export interface GameItemRepository {
    count(): Promise<number>;
    categoryCounts(): Promise<Array<{ category: string; count: number }>>;
    /** Replaces the whole dataset, reference tables included, in one transaction. */
    replaceAll(rows: GameItemRow[], references?: GameReferenceRow[]): Promise<void>;
    /** Every entry of one category, with full data (small categories only). */
    listCategory(category: string): Promise<GameItem[]>;
    /** Masterable entries, without their full data. */
    listMasterable(): Promise<GameItemSummaryRow[]>;
    /** Reference table JSON text, or null when not stored. */
    getReference(key: string): Promise<string | null>;
    get(uniqueName: string): Promise<GameItem | null>;
    getMany(uniqueNames: string[]): Promise<GameItem[]>;
    /** Entries of one category with one of these exact names. */
    findByNames(category: string, names: string[]): Promise<GameItem[]>;
    getSummaries(uniqueNames: string[]): Promise<GameItemSummaryRow[]>;
    /** Codex search: name contains the query (case-insensitive); exact and prefix matches first. */
    search(options: SearchOptions): Promise<{ items: GameItemSummaryRow[]; total: number }>;
}

function chunks<T>(values: T[], size: number): T[][] {
    const result: T[][] = [];
    for (let i = 0; i < values.length; i += size) {
        result.push(values.slice(i, i + size));
    }
    return result;
}

export function createGameItemRepository(client: DatabaseClient = db): GameItemRepository {
    return {
        count() {
            return client.gameItem.count();
        },

        async categoryCounts() {
            const groups = await client.gameItem.groupBy({
                by: ["category"],
                where: { excludeFromCodex: false },
                _count: { _all: true },
                orderBy: { category: "asc" },
            });
            return groups.map((group) => ({ category: group.category, count: group._count._all }));
        },

        async replaceAll(rows, references = []) {
            await client.$transaction(
                async (tx) => {
                    await tx.gameItem.deleteMany();
                    for (const chunk of chunks(rows, INSERT_CHUNK)) {
                        await tx.gameItem.createMany({ data: chunk });
                    }
                    await tx.gameReference.deleteMany();
                    if (references.length > 0) {
                        await tx.gameReference.createMany({ data: references });
                    }
                },
                { timeout: 120_000, maxWait: 10_000 }
            );
        },

        listCategory(category) {
            return client.gameItem.findMany({ where: { category }, orderBy: [{ nameLower: "asc" }, { uniqueName: "asc" }] });
        },

        listMasterable() {
            return client.gameItem.findMany({
                where: { masterable: true },
                select: SUMMARY_SELECT,
                orderBy: [{ category: "asc" }, { name: "asc" }, { uniqueName: "asc" }],
            });
        },

        async getReference(key) {
            const row = await client.gameReference.findUnique({ where: { key } });
            return row?.data ?? null;
        },

        get(uniqueName) {
            return client.gameItem.findUnique({ where: { uniqueName } });
        },

        async getMany(uniqueNames) {
            const unique = [...new Set(uniqueNames)];
            const results: GameItem[] = [];
            for (const chunk of chunks(unique, LOOKUP_CHUNK)) {
                results.push(...(await client.gameItem.findMany({ where: { uniqueName: { in: chunk } } })));
            }
            return results;
        },

        async findByNames(category, names) {
            const unique = [...new Set(names)];
            const results: GameItem[] = [];
            for (const chunk of chunks(unique, LOOKUP_CHUNK)) {
                results.push(...(await client.gameItem.findMany({ where: { category, name: { in: chunk } } })));
            }
            return results;
        },

        async getSummaries(uniqueNames) {
            const unique = [...new Set(uniqueNames)];
            const results: GameItemSummaryRow[] = [];
            for (const chunk of chunks(unique, LOOKUP_CHUNK)) {
                results.push(
                    ...(await client.gameItem.findMany({
                        where: { uniqueName: { in: chunk } },
                        select: SUMMARY_SELECT,
                    }))
                );
            }
            return results;
        },

        async search({ query, category, limit, offset }) {
            const needle = query.trim().toLowerCase();
            const where = {
                excludeFromCodex: false,
                ...(category ? { category } : {}),
                ...(needle ? { nameLower: { contains: needle } } : {}),
            };

            if (!needle) {
                const [items, total] = await Promise.all([
                    client.gameItem.findMany({
                        where,
                        select: SUMMARY_SELECT,
                        orderBy: [{ nameLower: "asc" }, { uniqueName: "asc" }],
                        skip: offset,
                        take: limit,
                    }),
                    client.gameItem.count({ where }),
                ]);
                return { items, total };
            }

            const [matches, total] = await Promise.all([
                client.gameItem.findMany({ where, select: { ...SUMMARY_SELECT, nameLower: true } }),
                client.gameItem.count({ where }),
            ]);

            const rank = (name: string) => (name === needle ? 0 : name.startsWith(needle) ? 1 : 2);
            const items = matches
                .sort((a, b) => rank(a.nameLower) - rank(b.nameLower) || a.name.localeCompare(b.name))
                .slice(offset, offset + limit)
                .map(({ nameLower: _ignored, ...summary }) => summary);

            return { items, total };
        },
    };
}
