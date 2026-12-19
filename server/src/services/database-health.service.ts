import type { DatabaseHealthResponse } from "@origin-companion/shared";

import { db, type DatabaseClient } from "../config/database.js";

type HealthCheckClient = Pick<DatabaseClient, "$queryRaw">;

/**
 * Runs a trivial query to confirm the database file can be opened and read.
 * Never throws; failures are reported as `offline` without internal details.
 */
export async function checkDatabaseHealth(
    client: HealthCheckClient = db
): Promise<DatabaseHealthResponse> {
    const started = performance.now();

    try {
        await client.$queryRaw`SELECT 1`;

        return {
            status: "online",
            provider: "sqlite",
            latencyMs: Math.round((performance.now() - started) * 100) / 100,
            timestamp: new Date().toISOString(),
        };
    } catch {
        return {
            status: "offline",
            provider: "sqlite",
            latencyMs: null,
            timestamp: new Date().toISOString(),
        };
    }
}
