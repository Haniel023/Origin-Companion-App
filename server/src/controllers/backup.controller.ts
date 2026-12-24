import type { ApiResponse } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import type { BackupService } from "../services/backup.service.js";
import { badRequest } from "../utils/http-error.js";

function send<T>(res: Response, data: T): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(200).json(body);
}

export function createBackupController(service: BackupService) {
    return {
        async exportBackup(_req, res) {
            // Personal data: never keep it in a shared or browser cache.
            res.setHeader("Cache-Control", "no-store");
            send(res, await service.exportBackup());
        },

        async restoreBackup(req, res) {
            if (typeof req.body !== "string" || req.body.trim() === "") {
                throw badRequest("Choose a backup file to restore.");
            }
            send(res, await service.restoreBackup(req.body));
        },
    } satisfies Record<string, RequestHandler>;
}
