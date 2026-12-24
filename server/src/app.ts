import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import { createDefaultDependencies, type AppDependencies } from "./dependencies.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { allowedOrigins, rejectCrossSiteWrites, requireLoopbackHost } from "./middleware/local-only.js";
import { createApiRouter } from "./routes/index.js";

export function createApp(deps: AppDependencies = createDefaultDependencies()): Express {
    const app = express();

    // Bound to loopback for now; do not trust X-Forwarded-* headers.
    app.set("trust proxy", false);

    const origins = allowedOrigins([env.CLIENT_URL, env.PREVIEW_URL]);

    app.use(helmet());
    // Local-only until authentication exists (see docs/security-review.md).
    app.use(requireLoopbackHost());
    app.use(cors({ origin: [...origins] }));
    app.use(rejectCrossSiteWrites(origins));
    app.use(express.json({ limit: "100kb" }));

    app.use("/api", createApiRouter(deps));

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

const app = createApp();

export default app;
