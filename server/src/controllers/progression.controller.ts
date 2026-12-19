import type { ApiResponse, ManualProgressUpdate } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { ProgressionService } from "../services/progression.service.js";

function send<T>(res: Response, data: T, status = 200): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(status).json(body);
}

export interface ProgressionController {
    getMastery: RequestHandler;
    getStarChart: RequestHandler;
    getQuests: RequestHandler;
    listManual: RequestHandler;
    setManual: RequestHandler;
    clearManual: RequestHandler;
}

export function createProgressionController(service: ProgressionService): ProgressionController {
    return {
        async getMastery(_req, res) {
            send(res, await service.getMastery());
        },

        async getStarChart(_req, res) {
            send(res, await service.getStarChart());
        },

        async getQuests(_req, res) {
            send(res, await service.getQuests());
        },

        async listManual(_req, res) {
            send(res, await service.listManual());
        },

        async setManual(_req, res) {
            const { body } = getValidated<ManualProgressUpdate>(res);
            send(res, await service.setManual(body));
        },

        async clearManual(_req, res) {
            send(res, await service.clearManual());
        },
    };
}
