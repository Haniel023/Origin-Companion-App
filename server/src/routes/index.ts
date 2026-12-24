import { Router } from "express";

import type { AppDependencies } from "../dependencies.js";
import { createAccountRouter } from "./account.routes.js";
import { createBackupRouter } from "./backup.routes.js";
import { createCodexRouter } from "./codex.routes.js";
import healthRoutes from "./health.routes.js";
import { createInventoryRouter } from "./inventory.routes.js";
import { createMarketRouter } from "./market.routes.js";
import { createPlannerRouter } from "./planner.routes.js";
import { createProgressionRouter } from "./progression.routes.js";
import { createWorldStateRouter } from "./world-state.routes.js";

export function createApiRouter(deps: AppDependencies): Router {
    const router = Router();

    router.use("/health", healthRoutes);
    router.use("/account", createAccountRouter(deps.accountService));
    router.use("/codex", createCodexRouter(deps.gameDataService));
    router.use("/progression", createProgressionRouter(deps.progressionService));
    router.use("/planner", createPlannerRouter(deps.plannerService));
    router.use("/market", createMarketRouter(deps.marketService));
    router.use("/world-state", createWorldStateRouter(deps.worldStateService));
    router.use("/inventory", createInventoryRouter(deps.inventoryService));
    router.use("/backup", createBackupRouter(deps.backupService));

    return router;
}
