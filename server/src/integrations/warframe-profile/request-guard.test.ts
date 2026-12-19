import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "../../config/database.js";
import { createAppSettingRepository } from "../../repositories/app-setting.repository.js";
import { createRequestGuard, type RequestGuardPolicy } from "./request-guard.js";

const settings = createAppSettingRepository(db);
const policy: RequestGuardPolicy = { maxPerHour: 3, minIntervalMs: 60_000, throttlePauseMs: 6 * 3_600_000 };

let clock = new Date("2026-12-19T10:00:00.000Z");
const advance = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
};
const guard = () => createRequestGuard(settings, () => clock, policy);

beforeEach(async () => {
    clock = new Date("2026-12-19T10:00:00.000Z");
    await db.appSetting.deleteMany();
});

afterAll(async () => {
    await db.$disconnect();
});

describe("request guard", () => {
    it("allows the first request and enforces the minimum interval", async () => {
        expect(await guard().acquire()).toEqual({ allowed: true });

        advance(30_000);
        const blocked = await guard().acquire();
        expect(blocked).toEqual({
            allowed: false,
            reason: "rate",
            retryAt: new Date("2026-12-19T10:01:00.000Z"),
        });

        advance(30_000);
        expect(await guard().acquire()).toEqual({ allowed: true });
    });

    it("caps requests per rolling hour, persisted across instances", async () => {
        for (let i = 0; i < 3; i += 1) {
            expect((await guard().acquire()).allowed).toBe(true);
            advance(120_000);
        }

        const decision = await guard().acquire();
        expect(decision.allowed).toBe(false);
        expect(await guard().nextAllowedAt()).toEqual(new Date("2026-12-19T11:00:00.000Z"));

        clock = new Date("2026-12-19T11:00:00.000Z");
        expect((await guard().acquire()).allowed).toBe(true);
    });

    it("pauses all requests after throttling", async () => {
        const until = await guard().pause();

        expect(until).toEqual(new Date("2026-12-19T16:00:00.000Z"));
        expect(await guard().acquire()).toMatchObject({ allowed: false, reason: "paused" });

        clock = new Date("2026-12-19T16:00:01.000Z");
        expect((await guard().acquire()).allowed).toBe(true);
    });

    it("does not record blocked attempts", async () => {
        await guard().acquire();
        advance(1_000);
        await guard().acquire();
        advance(59_000);

        expect((await guard().acquire()).allowed).toBe(true);
    });
});
