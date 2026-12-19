import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { createDatabaseClient, db } from "../config/database.js";
import { checkDatabaseHealth } from "./database-health.service.js";

type HealthClient = Parameters<typeof checkDatabaseHealth>[0];

afterAll(async () => {
    await db.$disconnect();
});

describe("checkDatabaseHealth", () => {
    it("reports online with a latency for a reachable database", async () => {
        const health = await checkDatabaseHealth(db);

        expect(health.status).toBe("online");
        expect(health.provider).toBe("sqlite");
        expect(health.latencyMs).toBeTypeOf("number");
        expect(health.latencyMs).toBeGreaterThanOrEqual(0);
        expect(Number.isNaN(Date.parse(health.timestamp))).toBe(false);
    });

    it("reports offline when the database file cannot be opened", async () => {
        const missing = join(tmpdir(), `missing-${randomUUID()}`, "nested", "db.sqlite");
        const client = createDatabaseClient(`file:${missing}`);

        try {
            const health = await checkDatabaseHealth(client);

            expect(health.status).toBe("offline");
            expect(health.latencyMs).toBeNull();
        } finally {
            await client.$disconnect().catch(() => undefined);
        }
    });

    it("reports offline without leaking error details when the query fails", async () => {
        const failing = {
            $queryRaw: () => Promise.reject(new Error("disk I/O error at C:\\secret\\path")),
        } as unknown as HealthClient;

        const health = await checkDatabaseHealth(failing);

        expect(health).toMatchObject({ status: "offline", latencyMs: null });
        expect(JSON.stringify(health)).not.toContain("secret");
    });
});
