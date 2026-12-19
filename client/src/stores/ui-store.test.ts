import { beforeEach, describe, expect, it } from "vitest";

import { readPersistedPreferences, useUiStore } from "./ui-store";

const STORAGE_KEY = "origin-companion:ui";

describe("readPersistedPreferences", () => {
  it("accepts a boolean sidebar preference", () => {
    expect(readPersistedPreferences({ sidebarCollapsed: true })).toEqual({ sidebarCollapsed: true });
  });

  it("ignores malformed or unexpected values", () => {
    expect(readPersistedPreferences({ sidebarCollapsed: "yes" })).toEqual({});
    expect(readPersistedPreferences(null)).toEqual({});
    expect(readPersistedPreferences("collapsed")).toEqual({});
    expect(readPersistedPreferences({ accountId: "123", sidebarCollapsed: false })).toEqual({
      sidebarCollapsed: false,
    });
  });
});

describe("useUiStore", () => {
  beforeEach(() => {
    useUiStore.setState({ sidebarCollapsed: false });
  });

  it("toggles the sidebar and persists only that flag", () => {
    useUiStore.getState().toggleSidebar();

    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({
      state: { sidebarCollapsed: true },
      version: 1,
    });
  });

  it("rehydrates a stored preference", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { sidebarCollapsed: true }, version: 1 })
    );

    await useUiStore.persist.rehydrate();

    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
  });

  it("keeps the default when the stored value is invalid", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { sidebarCollapsed: "yes" }, version: 1 })
    );

    await useUiStore.persist.rehydrate();

    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
  });
});
