import { Router } from "express";
import { z } from "zod";

import { createInventoryController } from "../controllers/inventory.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import type { InventoryService } from "../services/inventory.service.js";

const uniqueName = z.string().trim().min(1).max(300);

const itemUpdate = z.object({ uniqueName, quantity: z.number().int().min(0).max(10_000_000) }).strict();
const targetUpdate = z.object({ uniqueName, count: z.number().int().min(0).max(99) }).strict();
const guideQuery = z.object({ id: uniqueName }).strict();

export function createInventoryRouter(service: InventoryService): Router {
    const router = Router();
    const controller = createInventoryController(service);
    const limitWrites = rateLimit({ windowMs: 60_000, max: 120 });

    router.get("/", controller.getInventory);
    router.put("/items", limitWrites, validate({ body: itemUpdate }), controller.setItem);
    router.get("/crafting", controller.getCraftPlan);
    router.put("/crafting", limitWrites, validate({ body: targetUpdate }), controller.setTarget);
    router.get("/build-guide", validate({ query: guideQuery }), controller.getBuildGuide);

    return router;
}
