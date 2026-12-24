import express, { Router } from "express";

import { createBackupController } from "../controllers/backup.controller.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { BackupService } from "../services/backup.service.js";

/** A full backup at the entry limits is under 2 MB. */
const RESTORE_LIMIT = "2mb";

export function createBackupRouter(service: BackupService): Router {
    const router = Router();
    const controller = createBackupController(service);

    router.get("/", rateLimit({ windowMs: 60_000, max: 30 }), controller.exportBackup);
    router.post(
        "/restore",
        rateLimit({ windowMs: 60_000, max: 10 }),
        express.text({ type: ["text/*", "application/octet-stream"], limit: RESTORE_LIMIT }),
        controller.restoreBackup
    );

    return router;
}
