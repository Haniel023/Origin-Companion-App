import { db, type DatabaseClient } from "../config/database.js";
import type { MarketItemRow } from "../engines/market/market-engine.js";
import type { MarketItem, MarketSnapshot, MarketWatch } from "../generated/prisma/client.js";

export type { MarketItem, MarketSnapshot, MarketWatch };

const INSERT_CHUNK = 500;

/** Snapshot key: -1 and "" stand for "no rank" and "no subtype". */
export interface SnapshotKey {
    slug: string;
    rank: number | null;
    subtype: string | null;
    platform: string;
    crossplay: boolean;
}

export interface SnapshotValues {
    capturedAt: Date;
    sellCount: number;
    buyCount: number;
    lowestSell: number | null;
    medianSell: number | null;
    highestBuy: number | null;
}

export interface MarketRepository {
    count(): Promise<number>;
    replaceItems(rows: MarketItemRow[]): Promise<void>;
    search(query: string, limit: number, offset: number): Promise<{ items: MarketItem[]; total: number }>;
    get(slug: string): Promise<MarketItem | null>;
    getByIds(ids: string[]): Promise<MarketItem[]>;
    getBySlugs(slugs: string[]): Promise<MarketItem[]>;
    addSnapshot(key: SnapshotKey, values: SnapshotValues): Promise<void>;
    latestSnapshot(key: SnapshotKey): Promise<MarketSnapshot | null>;
    snapshotsSince(key: SnapshotKey, since: Date): Promise<MarketSnapshot[]>;
    listWatch(): Promise<MarketWatch[]>;
    getWatch(slug: string): Promise<MarketWatch | null>;
    upsertWatch(entry: { slug: string; rank: number | null; subtype: string | null; targetPrice: number | null }): Promise<MarketWatch>;
    removeWatch(slug: string): Promise<boolean>;
}

const keyWhere = (key: SnapshotKey) => ({
    slug: key.slug,
    rank: key.rank ?? -1,
    subtype: key.subtype ?? "",
    platform: key.platform,
    crossplay: key.crossplay,
});

export function createMarketRepository(client: DatabaseClient = db): MarketRepository {
    return {
        count: () => client.marketItem.count(),

        async replaceItems(rows) {
            await client.$transaction(
                async (tx) => {
                    await tx.marketItem.deleteMany();
                    for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
                        await tx.marketItem.createMany({ data: rows.slice(i, i + INSERT_CHUNK) });
                    }
                },
                { timeout: 60_000 }
            );
        },

        async search(query, limit, offset) {
            const needle = query.trim().toLowerCase();
            const where = needle ? { nameLower: { contains: needle } } : {};
            const [matches, total] = await Promise.all([
                client.marketItem.findMany({ where, orderBy: { nameLower: "asc" } }),
                client.marketItem.count({ where }),
            ]);
            const rank = (name: string) => (name === needle ? 0 : name.startsWith(needle) ? 1 : 2);
            const items = matches.sort((a, b) => rank(a.nameLower) - rank(b.nameLower) || a.nameLower.localeCompare(b.nameLower));
            return { items: items.slice(offset, offset + limit), total };
        },

        get: (slug) => client.marketItem.findUnique({ where: { slug } }),
        getByIds: (ids) => client.marketItem.findMany({ where: { id: { in: ids } } }),
        getBySlugs: (slugs) => client.marketItem.findMany({ where: { slug: { in: slugs } } }),

        async addSnapshot(key, values) {
            await client.marketSnapshot.create({ data: { ...keyWhere(key), ...values } });
        },

        latestSnapshot: (key) => client.marketSnapshot.findFirst({ where: keyWhere(key), orderBy: { capturedAt: "desc" } }),

        snapshotsSince: (key, since) =>
            client.marketSnapshot.findMany({ where: { ...keyWhere(key), capturedAt: { gte: since } }, orderBy: { capturedAt: "asc" } }),

        listWatch: () => client.marketWatch.findMany({ orderBy: { createdAt: "asc" } }),
        getWatch: (slug) => client.marketWatch.findUnique({ where: { slug } }),

        upsertWatch: ({ slug, ...values }) =>
            client.marketWatch.upsert({ where: { slug }, create: { slug, ...values }, update: values }),

        async removeWatch(slug) {
            const { count } = await client.marketWatch.deleteMany({ where: { slug } });
            return count > 0;
        },
    };
}
