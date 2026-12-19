import { describe, expect, it } from "vitest";

import { connectedState, DISCONNECTED } from "@/test/account-fixtures";
import { formatHours, formatMasteryRank, formatRelativeTime, formatXp } from "@/utils/format";
import { accountIdProblem, describeCooldown, normalizeAccountId } from "./account-id";
import { syncBadge } from "./sync-status";

describe("account ID input", () => {
  it("normalizes case and whitespace", () => {
    expect(normalizeAccountId("  0123456789ABCDEF01234567 ")).toBe("0123456789abcdef01234567");
  });

  it("explains what is wrong", () => {
    expect(accountIdProblem("")).toBe("Enter your account ID.");
    expect(accountIdProblem("abc")).toMatch(/24 characters; this has 3/);
    expect(accountIdProblem("zz23456789abcdef01234567")).toMatch(/0–9 and letters a–f/);
    expect(accountIdProblem(" 0123456789ABCDEF01234567")).toBeNull();
  });

  it("describes cooldowns", () => {
    expect(describeCooldown(60)).toBe("1 hour");
    expect(describeCooldown(360)).toBe("6 hours");
    expect(describeCooldown(1440)).toBe("24 hours (once a day)");
  });
});

describe("syncBadge", () => {
  it("summarizes trust in the data", () => {
    expect(syncBadge(DISCONNECTED).label).toBe("No account connected");
    expect(syncBadge(connectedState())).toEqual({ status: "success", label: "Up to date" });
    expect(syncBadge(connectedState({ stale: true })).status).toBe("warning");
    expect(syncBadge(connectedState({ status: "failed", stale: true })).label).toBe("Sync failed");
    expect(syncBadge(connectedState({ status: "throttled", stale: true })).label).toBe("Sync paused");
  });
});

describe("formatting", () => {
  const now = Date.parse("2026-12-19T12:00:00.000Z");

  it("formats relative times", () => {
    expect(formatRelativeTime("2026-12-19T11:59:40.000Z", now)).toBe("just now");
    expect(formatRelativeTime("2026-12-19T11:55:00.000Z", now)).toBe("5 minutes ago");
    expect(formatRelativeTime("2026-12-19T14:00:00.000Z", now)).toBe("in 2 hours");
    expect(formatRelativeTime("2026-12-18T12:00:00.000Z", now)).toBe("yesterday");
  });

  it("formats Mastery Rank including Legendary ranks", () => {
    expect(formatMasteryRank(12)).toEqual({ short: "12", long: "Mastery Rank 12" });
    expect(formatMasteryRank(30).short).toBe("30");
    expect(formatMasteryRank(33)).toEqual({ short: "L3", long: "Legendary 3" });
  });

  it("formats hours and XP", () => {
    expect(formatHours(360_000.5)).toBe("100 h");
    expect(formatHours(4_442_400)).toBe("1,234 h");
    expect(formatXp(1_600_000)).toBe("1.6M");
  });
});
