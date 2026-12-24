import type { ApiResponse } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import type { WorldStateService } from "../services/world-state.service.js";

function send<T>(res: Response, data: T): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(200).json(body);
}

export function createWorldStateController(service: WorldStateService) {
    return {
        async getWorldState(_req, res) {
            send(res, await service.getView());
        },

        async refresh(_req, res) {
            send(res, await service.refresh());
        },
    } satisfies Record<string, RequestHandler>;
}
