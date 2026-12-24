import { Router } from "express";

import { createWorldStateController } from "../controllers/world-state.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { WorldStateService } from "../services/world-state.service.js";

export function createWorldStateRouter(service: WorldStateService): Router {
    const router = Router();
    const controller = createWorldStateController(service);

    // The service itself asks the source at most once a minute; these limits only stop runaway clients.
    router.get("/", rateLimit({ windowMs: 60_000, max: 60 }), controller.getWorldState);
    router.post("/refresh", rateLimit({ windowMs: 60_000, max: 6 }), controller.refresh);

    return router;
}
