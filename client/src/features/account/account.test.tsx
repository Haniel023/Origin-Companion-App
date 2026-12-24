import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { connectedState, DISCONNECTED, PROFILE_VIEW, SNAPSHOT } from "@/test/account-fixtures";
import { fail, mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";

const ACCOUNT_ID = "0123456789abcdef01234567";

describe("connecting an account", () => {
  it("validates the ID locally and never sends a malformed one", async () => {
    const api = mockApi({ "GET /api/account": () => ok(DISCONNECTED) });
    renderApp("/");

    const input = await screen.findByLabelText("Warframe account ID");
    await userEvent.type(input, "12345");
    await userEvent.click(screen.getByRole("button", { name: "Connect account" }));

    expect(screen.getByText("Account IDs have 24 characters; this has 5.")).toBeTruthy();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(api.calls().some((request) => request.method === "POST")).toBe(false);
  });

  it("connects with a normalized ID and shows the account overview", async () => {
    let connected = false;
    const api = mockApi({
      "GET /api/account": () => ok(connected ? connectedState() : DISCONNECTED),
      "POST /api/account/connect": () => {
        connected = true;
        return ok(connectedState(), 201);
      },
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
    });
    renderApp("/");

    await userEvent.type(await screen.findByLabelText("Warframe account ID"), `  ${ACCOUNT_ID.toUpperCase()} `);
    await userEvent.click(screen.getByRole("button", { name: "Connect account" }));

    expect(await screen.findByText("Welcome back, SampleTenno.")).toBeTruthy();
    const connect = api.calls().find((request) => request.path === "/api/account/connect");
    expect(JSON.parse(connect?.body ?? "{}")).toEqual({ accountId: ACCOUNT_ID });

    // Unknown values are shown as unknown, not zero.
    const timePlayed = (await screen.findByText("Time played")).closest("[data-slot=card]") as HTMLElement;
    expect(within(timePlayed).getByText("—")).toBeTruthy();
    expect(within(timePlayed).getByText("Not in the profile data")).toBeTruthy();
  });

  it("shows the server's explanation when the lookup fails", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "POST /api/account/connect": () => fail(404, "No public profile was found for that account ID."),
    });
    renderApp("/");

    await userEvent.type(await screen.findByLabelText("Warframe account ID"), ACCOUNT_ID);
    await userEvent.click(screen.getByRole("button", { name: "Connect account" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No public profile was found");
  });

  it("imports a profile file as plain text", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "POST /api/account/import": () =>
        ok({ outcome: "created", message: "Profile imported.", state: DISCONNECTED }, 201),
    });
    renderApp("/");

    await userEvent.click(await screen.findByRole("tab", { name: "Import file" }));
    const file = new File(['{"Results":[{}]}'], "profile.json", { type: "application/json" });
    await userEvent.upload(screen.getByLabelText("Profile file"), file);
    await userEvent.click(screen.getByRole("button", { name: "Import profile" }));

    expect(await screen.findByText("Profile imported.")).toBeTruthy();
    const upload = api.calls().find((request) => request.path === "/api/account/import");
    expect(upload?.body).toBe('{"Results":[{}]}');
    expect(upload?.headers.get("Content-Type")).toMatch(/^text\/plain/);
  });
});

describe("connected account", () => {
  it("requests one launch sync when the app opens", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
      "POST /api/account/sync": () =>
        ok({ outcome: "cooldown", message: "Synced recently.", state: connectedState() }),
    });
    renderApp("/");

    await screen.findByText("Welcome back, SampleTenno.");
    await waitFor(() => expect(api.calls().filter((r) => r.path === "/api/account/sync")).toHaveLength(1));
    const sync = api.calls().find((request) => request.path === "/api/account/sync");
    expect(JSON.parse(sync?.body ?? "{}")).toEqual({ trigger: "launch" });
  });

  it("skips the launch sync while the cooldown is still running", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(connectedState({ nextAllowedAt: new Date(Date.now() + 3_600_000).toISOString() })),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
    });
    renderApp("/");

    await screen.findByText("Welcome back, SampleTenno.");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.calls().filter((r) => r.path === "/api/account/sync")).toHaveLength(0);
  });

  it("does not launch-sync imported accounts and explains how to update them", async () => {
    const state = connectedState({ liveSyncAvailable: false });
    const api = mockApi({
      "GET /api/account": () => ok(state),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
    });
    renderApp("/");

    expect(await screen.findByText("Not available — import a newer file to update")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
    expect(api.calls().some((request) => request.path === "/api/account/sync")).toBe(false);
  });

  it("disables manual sync during the cooldown and shows stale data warnings", async () => {
    mockApi({
      "GET /api/account": () =>
        ok({
          ...connectedState({
            status: "failed",
            errorCode: "unavailable",
            stale: true,
            nextAllowedAt: new Date(Date.now() + 3_600_000).toISOString(),
          }),
          preferences: { syncOnLaunch: false, cooldownMinutes: 120 },
        }),
      "GET /api/account/profile": () => ok({ ...PROFILE_VIEW, stale: true }),
    });
    renderApp("/");

    const button = await screen.findByRole("button", { name: "Sync now" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Showing your last good data")).toBeTruthy();
    expect(screen.getAllByText("Sync failed").length).toBeGreaterThan(0);
  });

  it("renders the profile dashboard with evidence notes", async () => {
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
      "GET /api/account/snapshots": () => ok([SNAPSHOT]),
      "POST /api/account/sync": () =>
        ok({ outcome: "cooldown", message: "Synced recently.", state: connectedState() }),
    });
    renderApp("/profile");

    expect(await screen.findByRole("heading", { name: "Mastery evidence" })).toBeTruthy();
    expect(screen.getByText("Mesa Prime")).toBeTruthy();
    expect(screen.getByText("Ostrons")).toBeTruthy();
    expect(screen.queryByText("Radio Legion 3")).toBeNull();
    expect(screen.getByText("Tier 1 records")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Not in public profile data" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Show 1 without progress" }));
    expect(screen.getByText("Radio Legion 3")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Snapshot history" })).toBeTruthy();
  });

  it("links names matched by game data to the Codex", async () => {
    const [mesa, rifle] = PROFILE_VIEW.profile.masteryXp.topItems;
    const matched = { ...mesa!, name: "Mesa Prime", nameSource: "metadata" as const, maxRank: 30 };
    const items = [matched, rifle!];
    mockApi({
      "GET /api/account": () => ok(connectedState()),
      "GET /api/account/profile": () =>
        ok({
          ...PROFILE_VIEW,
          profile: { ...PROFILE_VIEW.profile, masteryXp: { ...PROFILE_VIEW.profile.masteryXp, topItems: items, items } },
          metadata: { available: true, matchedItems: 1, totalItems: 2, fetchedAt: "2026-12-18T00:00:00.000Z" },
        }),
      "GET /api/account/snapshots": () => ok([SNAPSHOT]),
      "POST /api/account/sync": () =>
        ok({ outcome: "cooldown", message: "Synced recently.", state: connectedState() }),
    });
    renderApp("/profile");

    const link = await screen.findByRole("link", { name: "Mesa Prime" });
    expect(link.getAttribute("href")).toBe("/codex?item=%2FLotus%2FPowersuits%2FCowgirl%2FMesaPrime");
    expect(screen.getByText("Warframes · max rank 30")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Starting Rifle" })).toBeNull();
    expect(screen.getByText(/Game data matched 1 of 2 items/)).toBeTruthy();
  });

  it("disconnects after confirmation and returns to the connect form", async () => {
    let connected = true;
    const api = mockApi({
      "GET /api/account": () => ok(connected ? connectedState() : DISCONNECTED),
      "GET /api/account/profile": () => ok(PROFILE_VIEW),
      "POST /api/account/sync": () =>
        ok({ outcome: "cooldown", message: "Synced recently.", state: connectedState() }),
      "DELETE /api/account": () => {
        connected = false;
        return ok(DISCONNECTED);
      },
    });
    renderApp("/settings");

    await userEvent.click(await screen.findByRole("button", { name: "Disconnect account…" }));
    const dialog = await screen.findByRole("dialog", { name: "Disconnect this account?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete local data" }));

    expect(await screen.findByLabelText("Warframe account ID")).toBeTruthy();
    expect(api.calls().some((request) => request.method === "DELETE")).toBe(true);
  });

  it("saves sync preferences", async () => {
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "PUT /api/account/preferences": (request) => ok({ ...DISCONNECTED.preferences, ...JSON.parse(request.body ?? "{}") }),
    });
    renderApp("/settings");

    await userEvent.selectOptions(await screen.findByLabelText("Minimum time between live syncs"), "360");

    await waitFor(() =>
      expect(api.calls().find((request) => request.method === "PUT")?.body).toBe(JSON.stringify({ cooldownMinutes: 360 }))
    );
    expect(await screen.findByText("Saved.")).toBeTruthy();
  });
});
