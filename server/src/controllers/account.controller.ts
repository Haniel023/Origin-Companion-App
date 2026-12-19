import type { ApiResponse, SyncPreferences, SyncTrigger } from "@origin-companion/shared";
import type { Request, RequestHandler, Response } from "express";

import { getValidated } from "../middleware/validate.js";
import type { AccountService } from "../services/account.service.js";
import { badRequest } from "../utils/http-error.js";

function send<T>(res: Response, data: T, status = 200): void {
    const body: ApiResponse<T> = { success: true, data };
    res.status(status).json(body);
}

export interface AccountController {
    getState: RequestHandler;
    connect: RequestHandler;
    importProfile: RequestHandler;
    sync: RequestHandler;
    disconnect: RequestHandler;
    getProfile: RequestHandler;
    listSnapshots: RequestHandler;
    getPreferences: RequestHandler;
    updatePreferences: RequestHandler;
}

export function createAccountController(service: AccountService): AccountController {
    return {
        async getState(_req, res) {
            send(res, await service.getState());
        },

        async connect(_req, res) {
            const { body } = getValidated<{ accountId: string }>(res);
            send(res, await service.connect(body.accountId), 201);
        },

        async importProfile(req: Request, res) {
            if (typeof req.body !== "string" || req.body.trim() === "") {
                throw badRequest("Send the profile file contents as a text/plain request body.");
            }
            const result = await service.importDocument(req.body);
            send(res, result, result.outcome === "created" ? 201 : 200);
        },

        async sync(_req, res) {
            const { body } = getValidated<{ trigger: SyncTrigger }>(res);
            send(res, await service.sync(body.trigger));
        },

        async disconnect(_req, res) {
            await service.disconnect();
            send(res, await service.getState());
        },

        async getProfile(_req, res) {
            send(res, await service.getProfileView());
        },

        async listSnapshots(_req, res) {
            send(res, await service.listSnapshots());
        },

        async getPreferences(_req, res) {
            send(res, await service.getPreferences());
        },

        async updatePreferences(_req, res) {
            const { body } = getValidated<Partial<SyncPreferences>>(res);
            send(res, await service.updatePreferences(body));
        },
    };
}
