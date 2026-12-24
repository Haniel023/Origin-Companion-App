import dotenv from "dotenv";
import { z } from "zod";

import { DEFAULT_DATABASE_URL } from "./database-url.js";

dotenv.config({ quiet: true });

const envSchema = z.object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),

    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    CLIENT_URL: z.url().default("http://localhost:5173"),

    // The production build served by "npm run preview -w client"; also allowed to make changes.
    PREVIEW_URL: z.url().default("http://localhost:4173"),

    // Local SQLite database. Relative paths resolve against the server folder.
    DATABASE_URL: z
        .string()
        .startsWith("file:", "DATABASE_URL must be a SQLite file: URL")
        .default(DEFAULT_DATABASE_URL),

    // Live account lookups against Warframe's public profile endpoint.
    // "disabled" leaves profile file import as the only way to load data.
    PROFILE_LIVE_SYNC: z.enum(["enabled", "disabled"]).default("enabled"),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);
