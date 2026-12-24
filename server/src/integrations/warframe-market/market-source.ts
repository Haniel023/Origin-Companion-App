import type { MarketPreferences } from "@origin-companion/shared";
import { z } from "zod";

import { BodyTooLargeError, isTimeoutError, readBodyLimited } from "../../utils/http-body.js";

/**
 * warframe.market public API (v2, plus the v1 statistics endpoint that v2 has no equivalent for).
 * Read-only: this app never logs in, places orders or trades.
 *
 * The official overview gives a public limit of 3 requests per second, with stricter limits on some
 * endpoints and Cloudflare answering 429 (or 509 for too many connections). This client stays well
 * below that: one request at a time, at least MIN_INTERVAL_MS apart, and it stops sending anything
 * while a 429/509 backoff runs.
 */
export const MARKET_API = "https://api.warframe.market";
export const MARKET_SITE = "https://warframe.market";
export const MARKET_ASSETS = "https://warframe.market/static/assets/";
const USER_AGENT = "OriginCompanion/0.1 (personal Warframe companion; read-only)";
export const MIN_INTERVAL_MS = 600;
const DEFAULT_BACKOFF_SECONDS = 60;

const envelope = <T extends z.ZodType>(data: T) => z.object({ apiVersion: z.string().optional(), data, error: z.unknown().optional() });

const i18nSchema = z.object({
    en: z.object({
        name: z.string().min(1),
        thumb: z.string().optional(),
        wikiLink: z.string().url().optional().catch(undefined),
    }),
});

export const rawMarketItemSchema = z.object({
    id: z.string().min(1),
    slug: z.string().min(1).max(200),
    gameRef: z.string().default(""),
    tags: z.array(z.string()).default([]),
    i18n: i18nSchema,
    maxRank: z.number().int().nonnegative().optional(),
    ducats: z.number().int().nonnegative().optional(),
    vaulted: z.boolean().optional(),
    bulkTradable: z.boolean().optional(),
    subtypes: z.array(z.string()).optional(),
});
export type RawMarketItem = z.infer<typeof rawMarketItemSchema>;

export const rawMarketItemDetailSchema = rawMarketItemSchema.extend({
    setRoot: z.boolean().optional(),
    setParts: z.array(z.string()).optional(),
    quantityInSet: z.number().int().positive().optional(),
    tradable: z.boolean().optional(),
});
export type RawMarketItemDetail = z.infer<typeof rawMarketItemDetailSchema>;

export const rawOrderSchema = z.object({
    type: z.enum(["sell", "buy"]),
    platinum: z.number().int().nonnegative(),
    quantity: z.number().int().nonnegative(),
    rank: z.number().int().nonnegative().nullish(),
    subtype: z.string().nullish(),
    visible: z.boolean().default(true),
    updatedAt: z.string(),
    // Only what helps judge availability is kept; names and ids of other players are dropped.
    user: z.object({
        status: z.string(),
        platform: z.string().default("pc"),
        crossplay: z.boolean().default(false),
    }),
});
export type RawOrder = z.infer<typeof rawOrderSchema>;

const rawStatisticSchema = z.object({
    datetime: z.string(),
    volume: z.number().nonnegative(),
    min_price: z.number(),
    max_price: z.number(),
    avg_price: z.number(),
    median: z.number(),
    mod_rank: z.number().int().optional(),
    subtype: z.string().optional(),
});
export type RawStatistic = z.infer<typeof rawStatisticSchema>;

const statisticsSchema = z.object({
    payload: z.object({
        statistics_closed: z.object({ "90days": z.array(rawStatisticSchema) }),
    }),
});

export class MarketBackoffError extends Error {
    constructor(readonly retryAfterSeconds: number) {
        super(`warframe.market asked to slow down. Try again in ${retryAfterSeconds} seconds.`);
        this.name = "MarketBackoffError";
    }
}

export class MarketUpstreamError extends Error {
    constructor(message: string, readonly status: number | null = null) {
        super(message);
        this.name = "MarketUpstreamError";
    }
}

export interface MarketSource {
    fetchItems(): Promise<RawMarketItem[]>;
    fetchSet(slug: string): Promise<RawMarketItemDetail[]>;
    fetchOrders(slug: string, preferences: MarketPreferences): Promise<RawOrder[]>;
    fetchStatistics(slug: string, preferences: MarketPreferences): Promise<RawStatistic[]>;
    /** When a backoff is running, its end; otherwise null. */
    backoffUntil(): Date | null;
}

export interface MarketSourceOptions {
    fetch?: typeof fetch;
    minIntervalMs?: number;
    timeoutMs?: number;
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
}

const SLUG = /^[a-z0-9_]{1,200}$/;

export function createWarframeMarketSource(options: MarketSourceOptions = {}): MarketSource {
    const fetchImpl = options.fetch ?? fetch;
    const minInterval = options.minIntervalMs ?? MIN_INTERVAL_MS;
    const timeoutMs = options.timeoutMs ?? 20_000;
    const now = options.now ?? Date.now;
    const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

    let queue: Promise<unknown> = Promise.resolve();
    let lastRequestAt = 0;
    let backoffUntil = 0;
    const inFlight = new Map<string, Promise<unknown>>();

    function checkSlug(slug: string): string {
        if (!SLUG.test(slug)) throw new MarketUpstreamError("Invalid item slug.");
        return slug;
    }

    function headers(preferences?: MarketPreferences): Record<string, string> {
        return {
            Accept: "application/json",
            "User-Agent": USER_AGENT,
            Language: "en",
            ...(preferences ? { Platform: preferences.platform, Crossplay: String(preferences.crossplay) } : {}),
        };
    }

    async function send(path: string, init: Record<string, string>, maxBytes: number): Promise<unknown> {
        if (now() < backoffUntil) throw new MarketBackoffError(Math.ceil((backoffUntil - now()) / 1000));
        const wait = lastRequestAt + minInterval - now();
        if (wait > 0) await sleep(wait);
        if (now() < backoffUntil) throw new MarketBackoffError(Math.ceil((backoffUntil - now()) / 1000));
        lastRequestAt = now();

        let response: Response;
        try {
            response = await fetchImpl(`${MARKET_API}${path}`, { headers: init, signal: AbortSignal.timeout(timeoutMs) });
        } catch (error) {
            throw new MarketUpstreamError(isTimeoutError(error) ? "warframe.market did not answer in time." : "warframe.market could not be reached.");
        }

        if (response.status === 429 || response.status === 509) {
            await response.body?.cancel();
            const retryAfter = Number(response.headers.get("retry-after"));
            const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 3600) : DEFAULT_BACKOFF_SECONDS;
            backoffUntil = now() + seconds * 1000;
            throw new MarketBackoffError(seconds);
        }
        if (response.status === 404) {
            await response.body?.cancel();
            throw new MarketUpstreamError("warframe.market does not list that item.", 404);
        }
        if (!response.ok) {
            await response.body?.cancel();
            throw new MarketUpstreamError(`warframe.market answered with HTTP ${response.status}.`, response.status);
        }

        try {
            return JSON.parse(await readBodyLimited(response, maxBytes)) as unknown;
        } catch (error) {
            if (error instanceof BodyTooLargeError) throw new MarketUpstreamError("warframe.market sent more data than expected.");
            throw new MarketUpstreamError("warframe.market sent a response that is not JSON.");
        }
    }

    /** One request at a time, deduplicated while the same request is in flight. */
    function request(path: string, init: Record<string, string>, maxBytes: number): Promise<unknown> {
        const key = `${path}|${JSON.stringify(init)}`;
        const existing = inFlight.get(key);
        if (existing) return existing;

        const task = queue.then(() => send(path, init, maxBytes));
        queue = task.catch(() => undefined);
        inFlight.set(key, task);
        void task.catch(() => undefined).finally(() => inFlight.delete(key));
        return task;
    }

    function parse<T>(schema: z.ZodType<T>, body: unknown, what: string): T {
        const result = schema.safeParse(body);
        if (!result.success) throw new MarketUpstreamError(`warframe.market sent ${what} in an unexpected format.`);
        return result.data;
    }

    /** Validates entries one by one, dropping the few that do not match instead of failing everything. */
    function parseList<T>(schema: z.ZodType<T>, body: unknown, what: string): T[] {
        const list = parse(envelope(z.array(z.unknown())), body, what).data;
        const parsed = list.flatMap((entry) => {
            const result = schema.safeParse(entry);
            return result.success ? [result.data] : [];
        });
        if (list.length > 0 && parsed.length === 0) throw new MarketUpstreamError(`warframe.market sent ${what} in an unexpected format.`);
        return parsed;
    }

    return {
        backoffUntil: () => (now() < backoffUntil ? new Date(backoffUntil) : null),

        async fetchItems() {
            return parseList(rawMarketItemSchema, await request("/v2/items", headers(), 16 * 1024 * 1024), "the item list");
        },

        async fetchSet(slug) {
            const body = await request(`/v2/item/${checkSlug(slug)}/set`, headers(), 512 * 1024);
            const data = parse(envelope(z.object({ items: z.array(z.unknown()) })), body, "the set").data;
            return parseList(rawMarketItemDetailSchema, { data: data.items }, "the set");
        },

        async fetchOrders(slug, preferences) {
            const body = await request(`/v2/orders/item/${checkSlug(slug)}`, headers(preferences), 8 * 1024 * 1024);
            return parseList(rawOrderSchema, body, "orders").filter((order) => order.visible);
        },

        async fetchStatistics(slug, preferences) {
            const body = await request(`/v1/items/${checkSlug(slug)}/statistics`, headers(preferences), 4 * 1024 * 1024);
            return parse(statisticsSchema, body, "statistics").payload.statistics_closed["90days"];
        },
    };
}
