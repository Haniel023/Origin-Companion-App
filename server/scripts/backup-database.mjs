// Copies the local SQLite database to server/prisma/backups/ while the app may be running,
// using SQLite's online backup. The copy holds everything, including the connected account
// and profile snapshots: keep it private. Backups are ignored by Git (*.db).
//
//   npm run db:backup -w server
//
// Restore: stop the app, then copy a backup over server/prisma/origin-companion.db.
import "dotenv/config";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Database from "better-sqlite3";

const KEEP = 10;
const serverRoot = fileURLToPath(new URL("../", import.meta.url));
const url = process.env.DATABASE_URL ?? "file:./prisma/origin-companion.db";
if (!url.startsWith("file:")) throw new Error("DATABASE_URL must be a SQLite file: URL");
const source = path.resolve(serverRoot, url.slice("file:".length));
const folder = path.join(serverRoot, "prisma", "backups");
mkdirSync(folder, { recursive: true });

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const target = path.join(folder, `origin-companion-${stamp}.db`);

const database = new Database(source, { readonly: true, fileMustExist: true });
try {
  await database.backup(target);
} finally {
  database.close();
}
console.log(`Backed up the database to ${path.relative(process.cwd(), target)}`);

// Keep the newest backups only.
const old = readdirSync(folder)
  .filter((name) => /^origin-companion-\d{8}-\d{6}\.db$/.test(name))
  .sort()
  .reverse()
  .slice(KEEP);
for (const name of old) {
  rmSync(path.join(folder, name));
  console.log(`Removed old backup ${name}`);
}
