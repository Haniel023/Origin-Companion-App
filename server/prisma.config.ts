// Prisma CLI configuration (Prisma ORM 7). The CLI only finds this file when
// it runs from the server workspace, so relative SQLite paths resolve against
// the server folder, matching src/config/database-url.ts at runtime.
import "dotenv/config";
import path from "node:path";
import { defineConfig } from "prisma/config";

// Opt out of Prisma CLI usage telemetry unless explicitly configured.
process.env["CHECKPOINT_DISABLE"] ??= "1";

const DEFAULT_DATABASE_URL = "file:./prisma/origin-companion.db";

function resolveSqliteUrl(url: string): string {
  const filePath = url.replace(/^file:/, "");
  return `file:${path.resolve(process.cwd(), filePath)}`;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: resolveSqliteUrl(process.env["DATABASE_URL"] ?? DEFAULT_DATABASE_URL),
  },
});
