import { describe, expect, it } from "vitest";

import { MARKET_ORDERS, MARKET_STATISTICS } from "../../test/fixtures/market.js";
import {
    closedHistory,
    farmAdvice,
    gameRefCandidates,
    median,
    runsFor,
    summarizeOrders,
    variantsFor,
} from "./market-engine.js";

describe("order book", () => {
    it("uses in-game sellers for prices and ignores offline listings", () => {
        const book = summarizeOrders(MARKET_ORDERS["serration"]!, { rank: 0, subtype: null });

        // In-game rank 0 asks: 9, 10, 11, 12, 15, 30. Offline (3) and online (8) are not the headline.
        expect(book.sell).toMatchObject({ count: 7, ingameCount: 6, best: 9, medianOfBest: 11, sampleSize: 5 });
        expect(book.sell.top.map((listing) => listing.platinum)).toEqual([8, 9, 10, 11, 12]);
        expect(book.buy).toMatchObject({ count: 2, ingameCount: 1, best: 7, medianOfBest: 7, sampleSize: 1 });
        expect(book.totalListings).toBe(13);
    });

    it("prices each rank and subtype separately and falls back to online players", () => {
        expect(summarizeOrders(MARKET_ORDERS["serration"]!, { rank: 10, subtype: null }).sell.best).toBe(40);
        expect(summarizeOrders(MARKET_ORDERS["lith_a1_relic"]!, { rank: null, subtype: "radiant" }).sell.best).toBe(25);

        const onlineOnly = summarizeOrders(MARKET_ORDERS["braton_prime_barrel"]!, { rank: null, subtype: null });
        expect(onlineOnly.sell).toMatchObject({ ingameCount: 0, best: 15, sampleSize: 1 });
        expect(summarizeOrders([], { rank: null, subtype: null }).sell).toMatchObject({ count: 0, best: null, medianOfBest: null });
    });

    it("computes medians", () => {
        expect(median([])).toBeNull();
        expect(median([5, 1, 3])).toBe(3);
        expect(median([4, 1, 3, 2])).toBe(2.5);
    });

    it("chooses variants by rank or subtype", () => {
        expect(variantsFor({ maxRank: 10, subtypes: [] })).toEqual([
            { rank: 0, subtype: null },
            { rank: 10, subtype: null },
        ]);
        expect(variantsFor({ maxRank: null, subtypes: ["intact", "radiant"] })).toEqual([
            { rank: null, subtype: "intact" },
            { rank: null, subtype: "radiant" },
        ]);
        expect(variantsFor({ maxRank: null, subtypes: [] })).toEqual([{ rank: null, subtype: null }]);
        // Mods can have ranks and variants at once: each combination is priced on its own.
        expect(variantsFor({ maxRank: 10, subtypes: ["regular", "atragraph"] })).toEqual([
            { rank: 0, subtype: "regular" },
            { rank: 10, subtype: "regular" },
            { rank: 0, subtype: "atragraph" },
            { rank: 10, subtype: "atragraph" },
        ]);
    });
});

describe("closed order history", () => {
    it("keeps one rank, oldest first", () => {
        expect(closedHistory(MARKET_STATISTICS, { rank: 0, subtype: null })).toEqual([
            { date: "2026-12-18", volume: 25, median: 12, min: 9, max: 15, average: 12 },
            { date: "2026-12-19", volume: 30, median: 11, min: 8, max: 14, average: 11 },
        ]);
        expect(closedHistory(MARKET_STATISTICS, { rank: 10, subtype: null })).toHaveLength(1);
    });
});

describe("farming estimates", () => {
    it("turns drop chances into runs", () => {
        expect(runsFor(10)).toEqual({ expected: 10, within90: 22 });
        expect(runsFor(100)).toEqual({ expected: 1, within90: 1 });
        expect(runsFor(2).expected).toBe(50);
    });

    it("ranks sources by chance and explains relics and missing drops", () => {
        const advice = farmAdvice(
            {
                name: "Sample",
                tradable: true,
                drops: [
                    { location: "Lith A1 Relic", chance: 2, rarity: "Rare" },
                    { location: "Earth/E Prime (Exterminate)", chance: 11.06, rarity: "Uncommon" },
                    { location: "Earth/E Prime (Exterminate)", chance: 11.06, rarity: "Uncommon" },
                    { location: "Unknown odds", chance: null, rarity: null },
                ],
            },
            { isSet: false }
        );
        expect(advice.sources.map((source) => [source.location, source.isRelic])).toEqual([
            ["Earth/E Prime (Exterminate)", false],
            ["Lith A1 Relic", true],
        ]);
        expect(advice.notes.join(" ")).toMatch(/assume you already have the relic/);

        expect(farmAdvice({ name: "Vendor item", tradable: true, drops: [] }, { isSet: false }).notes[0]).toMatch(/vendor/);
        expect(farmAdvice(null, { isSet: false }).notes[0]).toMatch(/not in the local game data/);
        expect(farmAdvice(null, { isSet: true }).notes[0]).toMatch(/part by part/);
    });

    it("maps warframe.market part blueprints to game data components", () => {
        expect(gameRefCandidates("/Lotus/Types/Recipes/WarframeRecipes/MesaPrimeHelmetBlueprint")).toEqual([
            "/Lotus/Types/Recipes/WarframeRecipes/MesaPrimeHelmetBlueprint",
            "/Lotus/Types/Recipes/WarframeRecipes/MesaPrimeHelmetComponent",
        ]);
        expect(gameRefCandidates("/Lotus/Types/Recipes/WarframeRecipes/MesaPrimeBlueprint")).toEqual([
            "/Lotus/Types/Recipes/WarframeRecipes/MesaPrimeBlueprint",
        ]);
        expect(gameRefCandidates("")).toEqual([]);
    });
});
