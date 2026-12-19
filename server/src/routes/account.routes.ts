import express, { Router } from "express";
import { z } from "zod";

import { createAccountController } from "../controllers/account.controller.js";
import { accountIdSchema } from "../integrations/warframe-profile/account-id.js";
import { rateLimit } from "../middleware/rate-limit.js";
import { validate } from "../middleware/validate.js";
import { syncPreferencesSchema, type AccountService } from "../services/account.service.js";

/** Largest accepted profile file. Real exports are far smaller. */
export const IMPORT_LIMIT = "15mb";

const connectBody = z.object({ accountId: accountIdSchema });

const syncBody = z
    .object({ trigger: z.enum(["launch", "manual"]).default("manual") })
    .default({ trigger: "manual" });

const preferencesBody = syncPreferencesSchema
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, "Provide at least one preference");

export function createAccountRouter(service: AccountService): Router {
    const router = Router();
    const controller = createAccountController(service);
    const limitMutations = rateLimit({ windowMs: 60_000, max: 20 });

    router.get("/", controller.getState);
    router.delete("/", limitMutations, controller.disconnect);

    router.post("/connect", limitMutations, validate({ body: connectBody }), controller.connect);
    router.post(
        "/import",
        limitMutations,
        express.text({ type: ["text/*", "application/octet-stream"], limit: IMPORT_LIMIT }),
        controller.importProfile
    );
    router.post("/sync", limitMutations, validate({ body: syncBody }), controller.sync);

    router.get("/profile", controller.getProfile);
    router.get("/snapshots", controller.listSnapshots);

    router.get("/preferences", controller.getPreferences);
    router.put("/preferences", limitMutations, validate({ body: preferencesBody }), controller.updatePreferences);

    return router;
}
