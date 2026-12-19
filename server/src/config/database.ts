import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

import { PrismaClient } from "../generated/prisma/client.js";
import { resolveSqliteUrl } from "./database-url.js";
import { env } from "./env.js";

export type DatabaseClient = PrismaClient;

/** Creates a Prisma client for a SQLite `file:` URL (relative to the server folder). */
export function createDatabaseClient(databaseUrl: string = env.DATABASE_URL): DatabaseClient {
    const adapter = new PrismaBetterSqlite3({ url: resolveSqliteUrl(databaseUrl) });
    return new PrismaClient({ adapter });
}

/** The app-wide client. Prisma connects lazily on the first query. */
export const db: DatabaseClient = createDatabaseClient();

export async function disconnectDatabase(): Promise<void> {
    await db.$disconnect();
}
