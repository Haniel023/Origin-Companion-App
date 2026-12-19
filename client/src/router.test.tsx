import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { routes } from "@/router";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>
  );

  return router;
}

function sidebar() {
  return document.getElementById("app-sidebar") as HTMLElement;
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          data: {
            status: "online",
            application: "ORIGIN COMPANION",
            version: "0.1.0",
            timestamp: "2026-12-19T00:00:00.000Z",
            uptime: 1,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    )
  );
});

describe("application routes", () => {
  it("renders the Overview connect-account state at /", async () => {
    renderAt("/");

    expect(await screen.findByRole("heading", { level: 1, name: "Overview" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Connect your Warframe account" })).toBeTruthy();
    expect(screen.getByText("No account connected")).toBeTruthy();
  });

  it.each([
    ["/assistant", "Assistant"],
    ["/codex", "Codex"],
    ["/world-state", "World State"],
    ["/settings", "Settings"],
  ])("renders %s with matching heading, active link and title", async (path, label) => {
    renderAt(path);

    expect(await screen.findByRole("heading", { level: 1, name: label })).toBeTruthy();

    const active = within(sidebar()).getByRole("link", { current: "page" });
    expect(active.textContent).toBe(label);
    await waitFor(() => expect(document.title).toBe(`${label} · ORIGIN COMPANION`));
  });

  it("renders the 404 page for unknown paths without an active module", async () => {
    renderAt("/not-a-module");

    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeTruthy();
    expect(screen.getByText("/not-a-module")).toBeTruthy();
    expect(within(sidebar()).queryByRole("link", { current: "page" })).toBeNull();
  });

  it("serves the design preview route in development builds", async () => {
    renderAt("/dev/design-system");

    expect(await screen.findByRole("heading", { level: 1, name: "Design System" })).toBeTruthy();
  });

  it("moves focus to the main landmark after client-side navigation", async () => {
    const router = renderAt("/");
    await screen.findByRole("heading", { level: 1, name: "Overview" });

    await userEvent.click(within(sidebar()).getByRole("link", { name: "Market" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/market"));
    await screen.findByRole("heading", { level: 1, name: "Market" });
    expect(document.activeElement?.id).toBe("main-content");
  });
});
