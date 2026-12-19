import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const serverRoot = fileURLToPath(new URL("../../", import.meta.url));

function removeDatabase(file: string): void {
    for (const suffix of ["", "-journal", "-wal", "-shm"]) {
        rmSync(`${file}${suffix}`, { force: true });
    }
}

/** Applies the committed migrations to a fresh test database, removed afterwards. */
export default function setup(): () => void {
    const file = process.env["TEST_DATABASE_FILE"];

    if (!file) {
        throw new Error("TEST_DATABASE_FILE is not set (see vitest.config.ts)");
    }

    removeDatabase(file);

    const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");

    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
        cwd: serverRoot,
        env: { ...process.env, DATABASE_URL: `file:${file}`, CHECKPOINT_DISABLE: "1" },
        stdio: "pipe",
    });

    return () => removeDatabase(file);
}
