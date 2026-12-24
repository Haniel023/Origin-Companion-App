import { Router } from "express";
import { z } from "zod";

import { createMarketController } from "../controllers/market.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import { marketPreferencesSchema, type MarketService } from "../services/market.service.js";

const slugParams = z.object({ slug: z.string().regex(/^[a-z0-9_]{1,200}$/, "Invalid item slug") });

const searchQuery = z
    .object({
        q: z.string().trim().max(100).default(""),
        limit: z.coerce.number().int().min(1).max(50).default(20),
        offset: z.coerce.number().int().min(0).max(10_000).default(0),
    })
    .strict();

const itemQuery = z
    .object({
        rank: z.coerce.number().int().min(0).max(100).optional(),
        subtype: z.string().regex(/^[a-z0-9_]{1,40}$/).optional(),
    })
    .strict();

const preferencesUpdate = marketPreferencesSchema
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, "Provide at least one preference");

const watchBody = z
    .object({
        slug: z.string().regex(/^[a-z0-9_]{1,200}$/, "Invalid item slug"),
        rank: z.number().int().min(0).max(100).nullable().default(null),
        subtype: z.string().regex(/^[a-z0-9_]{1,40}$/).nullable().default(null),
        targetPrice: z.number().int().min(1).max(100_000).nullable().default(null),
    })
    .strict();

export function createMarketRouter(service: MarketService): Router {
    const router = Router();
    const controller = createMarketController(service);
    // Lookups can reach warframe.market; the upstream client also spaces and limits its own requests.
    const limitLookups = rateLimit({ windowMs: 60_000, max: 60 });
    const limitMutations = rateLimit({ windowMs: 60_000, max: 60 });

    router.get("/status", controller.getStatus);
    router.post("/items/refresh", rateLimit({ windowMs: 60_000, max: 5 }), controller.refreshItems);
    router.get("/search", validate({ query: searchQuery }), controller.search);
    router.get("/item/:slug", limitLookups, validate({ params: slugParams, query: itemQuery }), controller.getItem);
    router.get("/item/:slug/set", limitLookups, validate({ params: slugParams }), controller.compareSet);
    router.get("/preferences", controller.getPreferences);
    router.put("/preferences", limitMutations, validate({ body: preferencesUpdate }), controller.updatePreferences);
    router.get("/watchlist", controller.listWatch);
    router.put("/watchlist", limitMutations, validate({ body: watchBody }), controller.setWatch);
    router.delete("/watchlist/:slug", limitMutations, validate({ params: slugParams }), controller.removeWatch);
    router.post("/watchlist/refresh", rateLimit({ windowMs: 60_000, max: 6 }), controller.refreshWatch);

    return router;
}
