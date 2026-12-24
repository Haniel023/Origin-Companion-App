import { Router } from "express";
import { z } from "zod";

import { createProgressionController } from "../controllers/progression.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import { MANUAL_STATUSES, type ProgressionService } from "../services/progression.service.js";

const key = z.string().trim().min(1).max(300);

/** Each kind accepts its own statuses; null clears the entry. */
const manualUpdate = z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("item"), key, status: z.enum(MANUAL_STATUSES.item).nullable() }),
    z.strictObject({ kind: z.literal("node"), key, status: z.enum(MANUAL_STATUSES.node).nullable() }),
    z.strictObject({ kind: z.literal("node-steel-path"), key, status: z.enum(MANUAL_STATUSES["node-steel-path"]).nullable() }),
    z.strictObject({ kind: z.literal("quest"), key, status: z.enum(MANUAL_STATUSES.quest).nullable() }),
    z.strictObject({ kind: z.literal("objective"), key, status: z.enum(MANUAL_STATUSES.objective).nullable() }),
]);

export function createProgressionRouter(service: ProgressionService): Router {
    const router = Router();
    const controller = createProgressionController(service);
    const mutationLimit = rateLimit({ windowMs: 60_000, max: 120 });

    router.get("/mastery", controller.getMastery);
    router.get("/star-chart", controller.getStarChart);
    router.get("/quests", controller.getQuests);
    router.get("/manual", controller.listManual);
    router.put("/manual", mutationLimit, validate({ body: manualUpdate }), controller.setManual);
    router.delete("/manual", mutationLimit, controller.clearManual);

    return router;
}
