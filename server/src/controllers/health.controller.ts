import type { Request, Response } from "express";

import type {
    ApiResponse,
    DatabaseHealthResponse,
    HealthResponse,
} from "@origin-companion/shared";

import { checkDatabaseHealth } from "../services/database-health.service.js";

export function getHealth(
    _req: Request,
    res: Response
): void {
    const response: ApiResponse<HealthResponse> = {
        success: true,
        data: {
            status: "online",
            application: "ORIGIN COMPANION",
            version: "0.1.0",
            timestamp: new Date().toISOString(),
            uptime: Math.floor(process.uptime()),
        },
    };

    res.status(200).json(response);
}

export async function getDatabaseHealth(
    _req: Request,
    res: Response
): Promise<void> {
    const health = await checkDatabaseHealth();
    const online = health.status === "online";

    const response: ApiResponse<DatabaseHealthResponse> = online
        ? { success: true, data: health }
        : { success: false, data: health, message: "Database unavailable" };

    res.status(online ? 200 : 503).json(response);
}
