import dotenv from "dotenv";
import {z} from "zod";

dotenv.config();

const envSchema = z.object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),

    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    CLIENT_URL: z
    .string()
    .url()
    .default("http://localhost:5173"),
});

export const env = envSchema.parse(process.env);