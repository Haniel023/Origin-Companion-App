import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

// Each run gets its own throwaway SQLite file, migrated by the global setup.
const testDatabaseFile = join(tmpdir(), `origin-companion-test-${process.pid}.db`);
process.env["TEST_DATABASE_FILE"] = testDatabaseFile;

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    // One SQLite file is shared by all test files; avoid concurrent writers.
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: `file:${testDatabaseFile}`,
      CHECKPOINT_DISABLE: "1",
    },
  },
});
