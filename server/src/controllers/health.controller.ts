import type { Request, Response } from "express";

import type {
    ApiResponse,
    HealthResponse,
} from "@origin-companion/shared";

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