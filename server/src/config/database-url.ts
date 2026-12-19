import path from "node:path";
import { fileURLToPath } from "node:url";

/** The server workspace folder (same depth from src/config and dist/config). */
export const SERVER_ROOT = fileURLToPath(new URL("../../", import.meta.url));

export const DEFAULT_DATABASE_URL = "file:./prisma/origin-companion.db";

/**
 * Turns a SQLite `file:` URL into one with an absolute path. Relative paths
 * resolve against the server folder, as the Prisma CLI does (prisma.config.ts),
 * so the app and migrations always use the same database file.
 */
export function resolveSqliteUrl(url: string, root: string = SERVER_ROOT): string {
  if (!url.startsWith("file:")) {
    throw new Error("DATABASE_URL must be a SQLite file: URL");
  }

  const filePath = url.slice("file:".length);

  if (filePath.length === 0) {
    throw new Error("DATABASE_URL must include a file path");
  }

  return `file:${path.resolve(root, filePath)}`;
}
