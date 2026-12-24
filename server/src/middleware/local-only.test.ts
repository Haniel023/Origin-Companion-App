import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../app.js";
import { db } from "../config/database.js";
import { createTestDependencies } from "../test/test-dependencies.js";
import { allowedOrigins } from "./local-only.js";

afterAll(async () => {
    await db.$disconnect();
});

const app = createApp(createTestDependencies());

describe("local-only protection", () => {
    it("answers only requests addressed to localhost", async () => {
        await request(app).get("/api/health").set("Host", "localhost:3001").expect(200);
        await request(app).get("/api/health").set("Host", "127.0.0.1:3001").expect(200);
        await request(app).get("/api/health").set("Host", "[::1]:3001").expect(200);
        const rebound = await request(app).get("/api/health").set("Host", "rebind.example:3001").expect(403);
        expect(rebound.body).toEqual({ success: false, message: "This server only answers requests for localhost." });
        expect(rebound.headers["x-content-type-options"]).toBe("nosniff");
    });

    it("refuses changes sent by pages on other sites, including text/plain requests", async () => {
        const blocked = await request(app)
            .post("/api/backup/restore")
            .set("Origin", "https://evil.example")
            .set("Content-Type", "text/plain")
            .send("{}")
            .expect(403);
        expect(blocked.body.message).toBe("Changes are only accepted from the Origin Companion app.");
        await request(app).put("/api/inventory/items").set("Origin", "http://localhost:5174").send({ uniqueName: "/X", quantity: 1 }).expect(403);
        await request(app).delete("/api/progression/manual").set("Origin", "null").expect(403);
    });

    it("accepts changes from the app, the preview build and local programs", async () => {
        // Passing the origin check reaches the route, which then refuses the empty backup itself.
        for (const origin of ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173", undefined]) {
            const call = request(app).post("/api/backup/restore").set("Content-Type", "text/plain");
            if (origin) call.set("Origin", origin);
            const response = await call.send(" ");
            expect(response.status, origin ?? "no origin").toBe(400);
        }
        // Reads are left to CORS: the browser keeps the answer from other sites.
        const read = await request(app).get("/api/health").set("Origin", "https://evil.example").expect(200);
        expect(read.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("expands loopback origins to every loopback name", () => {
        expect([...allowedOrigins(["http://localhost:5173"])]).toEqual([
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://[::1]:5173",
        ]);
        expect([...allowedOrigins(["https://companion.example"])]).toEqual(["https://companion.example"]);
    });
});
