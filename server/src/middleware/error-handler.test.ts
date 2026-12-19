import express from "express";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";

import app from "../app.js";
import { db } from "../config/database.js";
import { HttpError, badRequest } from "../utils/http-error.js";
import { errorHandler, notFoundHandler } from "./error-handler.js";
import { getValidated, validate } from "./validate.js";

afterAll(async () => {
    await db.$disconnect();
});

/** A small app exercising the shared middleware with test-only routes. */
function buildTestApp() {
    const testApp = express();
    testApp.use(express.json({ limit: "1kb" }));

    testApp.get("/http-error", () => {
        throw new HttpError(409, "Already synchronizing");
    });

    testApp.get("/async-error", async () => {
        await Promise.resolve();
        throw new Error("database file at C:\\Users\\someone\\secret.db is locked");
    });

    testApp.get("/zod-error", () => {
        z.object({ id: z.string() }).parse({ id: 42 });
    });

    testApp.get("/bad-request", () => {
        throw badRequest("Account ID is required", [{ path: "accountId", message: "Required" }]);
    });

    testApp.post(
        "/items/:id",
        validate({
            params: z.object({ id: z.coerce.number().int().positive() }),
            query: z.object({ verbose: z.enum(["true", "false"]).optional() }),
            body: z.object({ name: z.string().min(1).max(20) }),
        }),
        (_req, res) => {
            const { params, query, body } = getValidated<
                { name: string },
                { verbose?: string },
                { id: number }
            >(res);
            res.json({ success: true, data: { id: params.id, verbose: query.verbose ?? null, name: body.name } });
        }
    );

    testApp.use(notFoundHandler);
    testApp.use(errorHandler);
    return testApp;
}

const testApp = buildTestApp();

describe("errorHandler", () => {
    it("returns an HttpError's status and message", async () => {
        const response = await request(testApp).get("/http-error").expect(409);
        expect(response.body).toEqual({ success: false, message: "Already synchronizing" });
    });

    it("hides details of unexpected (async) errors behind a generic 500", async () => {
        const response = await request(testApp).get("/async-error").expect(500);

        expect(response.body).toEqual({ success: false, message: "Internal server error" });
        expect(JSON.stringify(response.body)).not.toMatch(/secret|Users|stack/i);
    });

    it("maps ZodError to 400 with issues but no received values", async () => {
        const response = await request(testApp).get("/zod-error").expect(400);

        expect(response.body.message).toBe("Invalid request");
        expect(response.body.errors).toEqual([{ path: "id", message: expect.any(String) }]);
        expect(JSON.stringify(response.body)).not.toContain("42");
    });

    it("passes validation issues from badRequest", async () => {
        const response = await request(testApp).get("/bad-request").expect(400);
        expect(response.body).toEqual({
            success: false,
            message: "Account ID is required",
            errors: [{ path: "accountId", message: "Required" }],
        });
    });

    it("answers malformed JSON with a 400 JSON error, not an HTML stack trace", async () => {
        const response = await request(testApp)
            .post("/items/1")
            .set("Content-Type", "application/json")
            .send("{bad json")
            .expect(400);

        expect(response.headers["content-type"]).toMatch(/application\/json/);
        expect(response.body).toEqual({ success: false, message: "Malformed JSON body" });
    });

    it("answers oversized bodies with 413", async () => {
        const response = await request(testApp)
            .post("/items/1")
            .send({ name: "x".repeat(2000) })
            .expect(413);

        expect(response.body).toEqual({ success: false, message: "Request body too large" });
    });

    it("returns a JSON 404 for unknown routes", async () => {
        const response = await request(testApp).get("/nope").expect(404);
        expect(response.body).toEqual({ success: false, message: "Endpoint not found" });
    });
});

describe("validate middleware", () => {
    it("passes coerced, validated values to the handler", async () => {
        const response = await request(testApp)
            .post("/items/7?verbose=true")
            .send({ name: "Rhino" })
            .expect(200);

        expect(response.body.data).toEqual({ id: 7, verbose: "true", name: "Rhino" });
    });

    it("rejects invalid path params", async () => {
        const response = await request(testApp).post("/items/abc").send({ name: "Rhino" }).expect(400);

        expect(response.body.message).toBe("Invalid path");
        expect(response.body.errors[0].path).toBe("id");
    });

    it("rejects invalid query strings", async () => {
        const response = await request(testApp)
            .post("/items/1?verbose=maybe")
            .send({ name: "Rhino" })
            .expect(400);

        expect(response.body.message).toBe("Invalid query");
    });

    it("rejects invalid bodies with field paths", async () => {
        const response = await request(testApp).post("/items/1").send({ name: "" }).expect(400);

        expect(response.body.message).toBe("Invalid request body");
        expect(response.body.errors).toEqual([{ path: "name", message: expect.any(String) }]);
    });
});

describe("real app error handling", () => {
    it("answers malformed JSON to an API route with a JSON 400", async () => {
        const response = await request(app)
            .post("/api/health")
            .set("Content-Type", "application/json")
            .send("{bad")
            .expect(400);

        expect(response.body).toEqual({ success: false, message: "Malformed JSON body" });
    });

    it("sets security headers and no X-Powered-By", async () => {
        const response = await request(app).get("/api/health").expect(200);

        expect(response.headers["x-powered-by"]).toBeUndefined();
        expect(response.headers["x-content-type-options"]).toBe("nosniff");
    });
});
