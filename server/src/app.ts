import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";

import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import apiRoutes from "./routes/index.js";

export function createApp(): Express {
    const app = express();

    // Bound to loopback for now; do not trust X-Forwarded-* headers.
    app.set("trust proxy", false);

    app.use(helmet());
    app.use(cors({ origin: env.CLIENT_URL }));
    app.use(express.json({ limit: "100kb" }));

    app.use("/api", apiRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

const app = createApp();

export default app;
