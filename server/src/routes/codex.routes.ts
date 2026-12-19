import { Router } from "express";
import { z } from "zod";

import { createCodexController } from "../controllers/codex.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import type { GameDataService } from "../services/game-data.service.js";

const searchQuery = z.object({
    q: z.string().trim().max(100).default(""),
    category: z.string().trim().min(1).max(40).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(24),
    offset: z.coerce.number().int().min(0).max(20_000).default(0),
});

const itemQuery = z.object({ id: z.string().min(1).max(300) });

export function createCodexRouter(service: GameDataService): Router {
    const router = Router();
    const controller = createCodexController(service);

    router.get("/status", controller.getStatus);
    router.post("/refresh", rateLimit({ windowMs: 60_000, max: 5 }), controller.refresh);
    router.get("/search", validate({ query: searchQuery }), controller.search);
    router.get("/item", validate({ query: itemQuery }), controller.getItem);

    return router;
}
