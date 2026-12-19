import type { ApiResponse } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { GameDataService } from "../services/game-data.service.js";

function send<T>(res: Response, data: T, status = 200): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(status).json(body);
}

export interface CodexController {
    getStatus: RequestHandler;
    refresh: RequestHandler;
    search: RequestHandler;
    getItem: RequestHandler;
}

export function createCodexController(service: GameDataService): CodexController {
    return {
        async getStatus(_req, res) {
            send(res, await service.getStatus());
        },

        async refresh(_req, res) {
            send(res, await service.refresh(), 202);
        },

        async search(_req, res) {
            const { query } = getValidated<unknown, { q: string; category?: string; limit: number; offset: number }>(res);
            send(
                res,
                await service.search({
                    query: query.q,
                    category: query.category ?? null,
                    limit: query.limit,
                    offset: query.offset,
                })
            );
        },

        async getItem(_req, res) {
            const { query } = getValidated<unknown, { id: string }>(res);
            send(res, await service.getItem(query.id));
        },
    };
}
