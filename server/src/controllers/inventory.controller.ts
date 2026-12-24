import type { ApiResponse, CraftTargetUpdate, InventoryUpdate } from "@origin-companion/shared";
import type { RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { InventoryService } from "../services/inventory.service.js";

function send<T>(res: Response, data: T): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(200).json(body);
}

export function createInventoryController(service: InventoryService) {
    return {
        async getInventory(_req, res) {
            send(res, await service.getInventory());
        },

        async setItem(_req, res) {
            const { body } = getValidated<InventoryUpdate>(res);
            send(res, await service.setItem(body));
        },

        async getCraftPlan(_req, res) {
            send(res, await service.getCraftPlan());
        },

        async setTarget(_req, res) {
            const { body } = getValidated<CraftTargetUpdate>(res);
            send(res, await service.setTarget(body));
        },

        async getBuildGuide(_req, res) {
            const { query } = getValidated<unknown, { id: string }>(res);
            send(res, await service.getBuildGuide(query.id));
        },
    } satisfies Record<string, RequestHandler>;
}
