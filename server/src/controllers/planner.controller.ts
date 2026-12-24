import type { ApiResponse, PlannerPreferences } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { PlannerService } from "../services/planner.service.js";

function send<T>(res: Response, data: T, status = 200): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(status).json(body);
}

export interface PlannerController {
    getRoadmap: RequestHandler;
    getPreferences: RequestHandler;
    updatePreferences: RequestHandler;
}

export function createPlannerController(service: PlannerService): PlannerController {
    return {
        async getRoadmap(_req, res) {
            send(res, await service.getRoadmap());
        },

        async getPreferences(_req, res) {
            send(res, await service.getPreferences());
        },

        async updatePreferences(_req, res) {
            const { body } = getValidated<Partial<PlannerPreferences>>(res);
            send(res, await service.updatePreferences(body));
        },
    };
}
