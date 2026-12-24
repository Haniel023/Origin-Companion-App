import type { MarketPreferences } from "@origin-companion/shared";

import {
    MarketBackoffError,
    MarketUpstreamError,
    type MarketSource,
    type RawMarketItem,
    type RawMarketItemDetail,
    type RawOrder,
    type RawStatistic,
} from "../../integrations/warframe-market/market-source.js";

/**
 * Synthetic warframe.market data shaped like the v2 API after validation.
 * Prices, counts and dates are invented for tests.
 */
const item = (slug: string, name: string, gameRef: string, extra: Partial<RawMarketItem> = {}): RawMarketItem => ({
    id: `id-${slug}`,
    slug,
    gameRef,
    tags: [],
    i18n: { en: { name, thumb: `items/images/en/thumbs/${slug}.png` } },
    ...extra,
});

export const MARKET_ITEMS: RawMarketItem[] = [
    item("serration", "Serration", "/Lotus/Upgrades/Mods/Rifle/WeaponDamageAmountMod", { tags: ["mod", "rare", "rifle"], maxRank: 10 }),
    item("excalibur_chassis_blueprint", "Excalibur Chassis Blueprint", "/Lotus/Types/Recipes/WarframeRecipes/ExcaliburChassisBlueprint", {
        tags: ["component", "warframe"],
    }),
    item("braton_prime_set", "Braton Prime Set", "/Lotus/Weapons/Tenno/Rifle/BratonPrime", { tags: ["set", "prime", "weapon"], ducats: 100 }),
    item("braton_prime_receiver", "Braton Prime Receiver", "/Lotus/Types/Recipes/Weapons/WeaponParts/BratonPrimeReceiver", {
        tags: ["component", "prime"],
        ducats: 45,
        vaulted: true,
    }),
    item("braton_prime_barrel", "Braton Prime Barrel", "/Lotus/Types/Recipes/Weapons/WeaponParts/BratonPrimeBarrel", { tags: ["component", "prime"] }),
    item("vitality", "Vitality", "/Lotus/Upgrades/Mods/Warframe/AvatarHealthMaxMod", {
        tags: ["mod", "common", "warframe"],
        maxRank: 10,
        subtypes: ["regular", "atragraph"],
    }),
    item("lith_a1_relic", "Lith A1 Relic", "/Lotus/Types/Game/Projections/T1VoidProjectionA1Bronze", {
        tags: ["relic", "lith"],
        subtypes: ["intact", "radiant"],
    }),
];

const order = (
    type: "sell" | "buy",
    platinum: number,
    status: string,
    extra: Partial<RawOrder> = {},
    platform = "pc"
): RawOrder => ({
    type,
    platinum,
    quantity: 1,
    rank: 0,
    subtype: null,
    visible: true,
    updatedAt: "2026-12-20T00:00:00Z",
    user: { status, platform, crossplay: true },
    ...extra,
});

export const MARKET_ORDERS: Record<string, RawOrder[]> = {
    serration: [
        order("sell", 12, "ingame"),
        order("sell", 10, "ingame"),
        order("sell", 11, "ingame"),
        order("sell", 15, "ingame"),
        order("sell", 30, "ingame"),
        order("sell", 9, "ingame"),
        order("sell", 3, "offline"),
        order("sell", 8, "online"),
        order("sell", 40, "ingame", { rank: 10 }),
        order("buy", 7, "ingame"),
        order("buy", 6, "online"),
        order("buy", 20, "offline"),
        order("buy", 35, "ingame", { rank: 10 }),
    ],
    braton_prime_set: [order("sell", 50, "ingame", { rank: null }), order("sell", 55, "ingame", { rank: null })],
    braton_prime_receiver: [order("sell", 20, "ingame", { rank: null }), order("sell", 22, "ingame", { rank: null })],
    braton_prime_barrel: [order("sell", 15, "online", { rank: null })],
    excalibur_chassis_blueprint: [],
    vitality: [
        order("sell", 4, "ingame", { subtype: "regular" }),
        order("sell", 20, "ingame", { rank: 10, subtype: "regular" }),
        order("sell", 200, "ingame", { rank: 10, subtype: "atragraph" }),
    ],
    lith_a1_relic: [
        order("sell", 5, "ingame", { rank: null, subtype: "intact" }),
        order("sell", 25, "ingame", { rank: null, subtype: "radiant" }),
    ],
};

export const MARKET_STATISTICS: RawStatistic[] = [
    { datetime: "2026-12-19T00:00:00.000+00:00", volume: 30, min_price: 8, max_price: 14, avg_price: 11, median: 11, mod_rank: 0 },
    { datetime: "2026-12-18T00:00:00.000+00:00", volume: 25, min_price: 9, max_price: 15, avg_price: 12, median: 12, mod_rank: 0 },
    { datetime: "2026-12-19T00:00:00.000+00:00", volume: 4, min_price: 35, max_price: 45, avg_price: 40, median: 40, mod_rank: 10 },
];

function bySlug(slug: string): RawMarketItem {
    const found = MARKET_ITEMS.find((entry) => entry.slug === slug);
    if (!found) throw new Error(`No fixture item ${slug}`);
    return found;
}

const SETS: Record<string, RawMarketItemDetail[]> = {
    braton_prime_set: [
        { ...bySlug("braton_prime_set"), setRoot: true },
        { ...bySlug("braton_prime_receiver"), setRoot: false, quantityInSet: 1 },
        { ...bySlug("braton_prime_barrel"), setRoot: false, quantityInSet: 2 },
    ],
};

export interface FakeMarketSource {
    source: MarketSource;
    calls: string[];
    /** Makes the next requests fail as if warframe.market answered 429. */
    backoff(seconds: number): void;
    failStatistics(): void;
}

export function fakeMarketSource(): FakeMarketSource {
    const calls: string[] = [];
    let backoffSeconds = 0;
    let statisticsFail = false;
    const guard = () => {
        if (backoffSeconds > 0) throw new MarketBackoffError(backoffSeconds);
    };

    const source: MarketSource = {
        backoffUntil: () => (backoffSeconds > 0 ? new Date(Date.now() + backoffSeconds * 1000) : null),
        async fetchItems() {
            calls.push("items");
            guard();
            return MARKET_ITEMS;
        },
        async fetchSet(slug) {
            calls.push(`set:${slug}`);
            guard();
            const set = SETS[slug];
            if (!set) throw new MarketUpstreamError("warframe.market does not list that item.", 404);
            return set;
        },
        async fetchOrders(slug, preferences: MarketPreferences) {
            calls.push(`orders:${slug}:${preferences.platform}`);
            guard();
            return MARKET_ORDERS[slug] ?? [];
        },
        async fetchStatistics(slug) {
            calls.push(`statistics:${slug}`);
            guard();
            if (statisticsFail) throw new MarketUpstreamError("warframe.market answered with HTTP 500.", 500);
            return slug === "serration" ? MARKET_STATISTICS : [];
        },
    };

    return {
        source,
        calls,
        backoff: (seconds) => {
            backoffSeconds = seconds;
        },
        failStatistics: () => {
            statisticsFail = true;
        },
    };
}
