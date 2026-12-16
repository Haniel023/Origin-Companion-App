import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";

const app = express();

app.use(helmet());

app.use(
    cors({
        origin: env.CLIENT_URL,
    })
);

app.use(express.json());
app.use("/api", apiRoutes);
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint not found",
    });
});

export default app;