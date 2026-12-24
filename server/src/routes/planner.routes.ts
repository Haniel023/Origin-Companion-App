import { Router } from "express";

import { createPlannerController } from "../controllers/planner.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import { plannerPreferencesSchema, type PlannerService } from "../services/planner.service.js";

const preferencesUpdate = plannerPreferencesSchema
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, "Provide at least one preference");

export function createPlannerRouter(service: PlannerService): Router {
    const router = Router();
    const controller = createPlannerController(service);

    router.get("/roadmap", controller.getRoadmap);
    router.get("/preferences", controller.getPreferences);
    router.put(
        "/preferences",
        rateLimit({ windowMs: 60_000, max: 60 }),
        validate({ body: preferencesUpdate }),
        controller.updatePreferences
    );

    return router;
}
