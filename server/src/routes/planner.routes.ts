import { Router } from "express";
import { z } from "zod";

import { createPlannerController } from "../controllers/planner.controller.js";
import { SESSION_FOCUS, SESSION_MINUTES } from "../engines/planner/session.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import { plannerPreferencesSchema, type PlannerService } from "../services/planner.service.js";

const preferencesUpdate = plannerPreferencesSchema
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, "Provide at least one preference");

const sessionQuery = z
    .object({
        minutes: z
            .enum(SESSION_MINUTES.map(String) as [string, ...string[]])
            .default("60")
            .transform(Number),
        focus: z.enum(SESSION_FOCUS).default("balanced"),
    })
    .strict();

export function createPlannerRouter(service: PlannerService): Router {
    const router = Router();
    const controller = createPlannerController(service);

    router.get("/roadmap", controller.getRoadmap);
    router.get("/session", validate({ query: sessionQuery }), controller.getSession);
    router.get("/preferences", controller.getPreferences);
    router.put(
        "/preferences",
        rateLimit({ windowMs: 60_000, max: 60 }),
        validate({ body: preferencesUpdate }),
        controller.updatePreferences
    );

    return router;
}
