import type { BackupDocument } from "@origin-companion/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DISCONNECTED } from "@/test/account-fixtures";
import { fail, mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";
import { backupFileName, MAX_BACKUP_BYTES } from "./backup-api";

/** Synthetic backup; values are illustrative. */
const BACKUP: BackupDocument = {
  format: "origin-companion-backup",
  version: 1,
  exportedAt: "2026-12-24T12:00:00.000Z",
  preferences: { sync: null, planner: { goals: ["mastery"], hideSpoilers: true }, market: null },
  manualProgress: [{ kind: "item", key: "/Lotus/Sample/Item", status: "mastered" }],
  watchlist: [],
  inventory: [{ uniqueName: "/Lotus/Sample/Ferrite", quantity: 10 }],
  craftTargets: [],
};

const backupFile = (text = JSON.stringify(BACKUP)) => new File([text], "origin-companion-backup-2026-12-24.json", { type: "application/json" });

describe("Backup", () => {
  it("downloads a backup file named by its date", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/backup": () => ok(BACKUP),
    });
    // jsdom has no object URLs: provide them for this test only.
    const original = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
    const createObjectURL = vi.fn((blob: Blob) => (blob.size > 0 ? "blob:backup" : ""));
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    });
    try {
      renderApp("/settings");

      await userEvent.click(await screen.findByRole("button", { name: "Download backup" }));

      await vi.waitFor(() => expect(clicked).toEqual(["origin-companion-backup-2026-12-24.json"]));
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:backup");
    } finally {
      Object.assign(URL, original);
    }
  });

  it("restores a file after confirmation and reports what was replaced", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "POST /api/backup/restore": () => ok({ preferences: 1, manualProgress: 1, watchlist: 0, inventory: 1, craftTargets: 0 }),
    });
    renderApp("/settings");

    await userEvent.upload(await screen.findByLabelText("Backup file to restore"), backupFile());
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/will be replaced by the contents of origin-companion-backup-2026-12-24.json/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Replace with backup" }));

    expect(
      await screen.findByText(
        "Restored 1 manual progress entry, 1 inventory entry, 0 crafting targets, 0 watched items, 1 preference group."
      )
    ).toBeTruthy();
    const post = api.calls().find((request) => request.method === "POST");
    expect(post?.body).toBe(JSON.stringify(BACKUP));
    expect(post?.headers.get("Content-Type")).toMatch(/^text\/plain/);
  });

  it("shows why a backup was refused and keeps the dialog open", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "POST /api/backup/restore": () => ({
        status: 400,
        body: {
          success: false,
          message: "The backup could not be restored: some entries are invalid. Nothing was changed.",
          errors: [{ path: "manualProgress.0.status", message: "Invalid option" }],
        },
      }),
    });
    renderApp("/settings");

    await userEvent.upload(await screen.findByLabelText("Backup file to restore"), backupFile());
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Replace with backup" }));

    expect(await within(dialog).findByText(/Nothing was changed/)).toBeTruthy();
    expect(within(dialog).getByText("manualProgress.0.status: Invalid option")).toBeTruthy();
  });

  it("refuses files larger than any backup before sending them", async () => {
    const api = mockApi({ "GET /api/account": () => ok(DISCONNECTED), "POST /api/backup/restore": () => fail(500, "Should not be called") });
    renderApp("/settings");

    await userEvent.upload(await screen.findByLabelText("Backup file to restore"), backupFile("x".repeat(MAX_BACKUP_BYTES + 1)));

    expect(await screen.findByText(/larger than any backup/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.calls().some((request) => request.method === "POST")).toBe(false);
  });

  it("names files by the export date", () => {
    expect(backupFileName("2026-01-05T23:59:00.000Z")).toBe("origin-companion-backup-2026-01-05.json");
  });
});
