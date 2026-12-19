import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import app from "./app.js";
import { db } from "./config/database.js";

afterAll(async () => {
    await db.$disconnect();
});

describe("GET /api/health", () => {
    it("keeps the agreed response contract", async () => {
        const response = await request(app).get("/api/health").expect(200);

        expect(response.headers["content-type"]).toMatch(/application\/json/);
        expect(Object.keys(response.body)).toEqual(["success", "data"]);
        expect(response.body.success).toBe(true);
        expect(Object.keys(response.body.data).sort()).toEqual(
            ["application", "status", "timestamp", "uptime", "version"]
        );
        expect(response.body.data).toMatchObject({
            status: "online",
            application: "ORIGIN COMPANION",
            version: "0.1.0",
        });
        expect(response.body.data.uptime).toBeTypeOf("number");
        expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
    });
});

describe("GET /api/health/database", () => {
    it("reports the database online", async () => {
        const response = await request(app).get("/api/health/database").expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toMatchObject({ status: "online", provider: "sqlite" });
        expect(response.body.data.latencyMs).toBeTypeOf("number");
    });
});

describe("unknown endpoints", () => {
    it("return a JSON 404", async () => {
        const response = await request(app).get("/api/does-not-exist").expect(404);

        expect(response.body).toEqual({ success: false, message: "Endpoint not found" });
    });
});
