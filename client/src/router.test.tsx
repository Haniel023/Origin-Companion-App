import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";

function sidebar() {
  return document.getElementById("app-sidebar") as HTMLElement;
}

beforeEach(() => {
  mockApi({ "GET /api/account": () => ok(DISCONNECTED) });
});

describe("application routes", () => {
  it("renders the Overview connect-account state at /", async () => {
    renderApp("/");

    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Connect your Warframe account" })).toBeTruthy();
    expect(screen.getAllByText("No account connected").length).toBeGreaterThan(0);
  });

  it.each([
    ["/assistant", "Assistant"],
    ["/codex", "Codex"],
    ["/world-state", "World State"],
    ["/settings", "Settings"],
  ])("renders %s with matching heading, active link and title", async (path, label) => {
    renderApp(path);

    expect(await screen.findByRole("heading", { level: 1, name: label })).toBeTruthy();

    const active = within(sidebar()).getByRole("link", { current: "page" });
    expect(active.textContent).toBe(label);
    await waitFor(() => expect(document.title).toBe(`${label} · ORIGIN COMPANION`));
  });

  it("renders the 404 page for unknown paths without an active module", async () => {
    renderApp("/not-a-module");

    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
    expect(screen.getByText("/not-a-module")).toBeTruthy();
    expect(within(sidebar()).queryByRole("link", { current: "page" })).toBeNull();
  });

  it("serves the design preview route in development builds", async () => {
    renderApp("/dev/design-system");

    expect(await screen.findByRole("heading", { level: 1, name: "Design System" })).toBeTruthy();
  });

  it("moves focus to the main landmark after client-side navigation", async () => {
    const { router } = renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "Overview" });

    await userEvent.click(within(sidebar()).getByRole("link", { name: "Market" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/market"));
    await screen.findByRole("heading", { level: 1, name: "Market" });
    expect(document.activeElement?.id).toBe("main-content");
  });
});
