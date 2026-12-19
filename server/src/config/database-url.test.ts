import path from "node:path";
import { describe, expect, it } from "vitest";

import { resolveSqliteUrl, SERVER_ROOT } from "./database-url.js";

describe("resolveSqliteUrl", () => {
    const root = path.resolve("/srv/origin-companion/server");

    it("resolves relative paths against the given root", () => {
        expect(resolveSqliteUrl("file:./prisma/app.db", root)).toBe(
            `file:${path.resolve(root, "prisma/app.db")}`
        );
    });

    it("keeps absolute paths", () => {
        const absolute = path.resolve("/data/app.db");
        expect(resolveSqliteUrl(`file:${absolute}`, root)).toBe(`file:${absolute}`);
    });

    it("defaults to the server folder", () => {
        expect(resolveSqliteUrl("file:./x.db")).toBe(
            `file:${path.resolve(SERVER_ROOT, "x.db")}`
        );
    });

    it("rejects non-file URLs and empty paths", () => {
        expect(() => resolveSqliteUrl("postgres://localhost/db")).toThrow();
        expect(() => resolveSqliteUrl("file:")).toThrow();
    });
});
