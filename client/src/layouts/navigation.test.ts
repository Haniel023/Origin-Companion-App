import { describe, expect, it } from "vitest";

import {
  findNavItem,
  getNavItem,
  isNavItemActive,
  itemsInGroup,
  mobileTabItems,
  moreItems,
  navGroups,
  navItems,
  type ModuleId,
} from "./navigation";

describe("navigation registry", () => {
  it("defines the 11 modules from the specification with unique ids and paths", () => {
    expect(navItems.map((item) => item.path)).toEqual([
      "/",
      "/assistant",
      "/roadmap",
      "/profile",
      "/mastery",
      "/star-chart",
      "/codex",
      "/market",
      "/world-state",
      "/inventory",
      "/settings",
    ]);
    expect(new Set(navItems.map((item) => item.id)).size).toBe(navItems.length);
  });

  it("places every module in a known group", () => {
    const groupIds = new Set(navGroups.map((group) => group.id));
    for (const item of navItems) {
      expect(groupIds.has(item.group)).toBe(true);
    }
    expect(navGroups.flatMap((group) => itemsInGroup(navItems, group.id))).toHaveLength(11);
  });

  it("splits modules into the four mobile tabs and the More drawer", () => {
    expect(mobileTabItems.map((item) => item.label)).toEqual([
      "Overview",
      "Assistant",
      "Roadmap",
      "Market",
    ]);
    expect(moreItems).toHaveLength(7);
  });
});

describe("isNavItemActive", () => {
  const overview = getNavItem("overview");
  const codex = getNavItem("codex");

  it("matches Overview only on the exact root path", () => {
    expect(isNavItemActive(overview, "/")).toBe(true);
    expect(isNavItemActive(overview, "/codex")).toBe(false);
  });

  it("matches nested paths on segment boundaries only", () => {
    expect(isNavItemActive(codex, "/codex")).toBe(true);
    expect(isNavItemActive(codex, "/codex/items/rhino")).toBe(true);
    expect(isNavItemActive(codex, "/codexes")).toBe(false);
  });
});

describe("lookups", () => {
  it("finds the module for a path, or nothing", () => {
    expect(findNavItem("/world-state")?.label).toBe("World State");
    expect(findNavItem("/does-not-exist")).toBeUndefined();
  });

  it("throws for an unknown module id", () => {
    expect(() => getNavItem("nope" as ModuleId)).toThrow();
  });
});
