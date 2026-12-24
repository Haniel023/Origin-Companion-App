import type { BuildGuide, CodexItemDetail, CraftPlanView, GameDataStatus, InventoryView } from "@origin-companion/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { codexItemPath } from "@/features/codex/codex-labels";
import { DISCONNECTED } from "@/test/account-fixtures";
import { mockApi, ok } from "@/test/api-mock";
import { renderApp } from "@/test/render-app";
import { formatBuildTime, formatCredits } from "./inventory-format";

/** Synthetic data for tests; names and numbers are illustrative. */
const FERRITE = "/Lotus/Sample/Ferrite";
const DUAL = "/Lotus/Sample/DualPistol";

const EMPTY_INVENTORY: InventoryView = { entries: [], masteredItems: 120, profileSyncedAt: "2026-12-24T00:00:00.000Z", gameDataAvailable: true };

const EMPTY_PLAN: CraftPlanView = {
  targets: [],
  requirements: [],
  credits: 0,
  longestBuildSeconds: 0,
  notes: ["Sample note about part recipes."],
  gameDataAvailable: true,
};

const PLAN: CraftPlanView = {
  ...EMPTY_PLAN,
  targets: [
    {
      uniqueName: DUAL,
      name: "Sample Dual Pistols",
      count: 1,
      tree: {
        uniqueName: DUAL,
        name: "Sample Dual Pistols",
        category: "Secondary",
        count: 1,
        credits: 25000,
        buildSeconds: 43200,
        leaf: false,
        unknown: false,
        children: [{ uniqueName: FERRITE, name: "Ferrite", category: "Resources", count: 1000, credits: 0, buildSeconds: 0, leaf: true, unknown: false, children: [] }],
      },
    },
  ],
  requirements: [
    {
      uniqueName: FERRITE,
      name: "Ferrite",
      category: "Resources",
      needed: 1000,
      have: 600,
      missing: 400,
      tradable: false,
      sources: [{ location: "Sample Node", chance: 50 }],
    },
  ],
  credits: 25000,
  longestBuildSeconds: 43200,
};

const READY_STATUS: GameDataStatus = {
  available: true,
  itemCount: 2,
  fetchedAt: "2026-12-18T00:00:00.000Z",
  sourceRef: "abcdef1234567890",
  sourceUpdatedAt: null,
  referenceRef: null,
  stale: false,
  refreshing: false,
  lastError: null,
  nextRefreshAllowedAt: null,
  categories: [{ category: "Secondary", count: 1 }],
  attribution: "Sample attribution text.",
};

const DUAL_DETAIL: CodexItemDetail = {
  uniqueName: DUAL,
  name: "Sample Dual Pistols",
  category: "Secondary",
  type: "Dual Pistols",
  detail: null,
  masteryReq: null,
  masterable: true,
  tradable: false,
  isPrime: false,
  vaulted: null,
  description: null,
  maxRank: 30,
  releaseDate: null,
  wikiUrl: null,
  stats: [],
  abilities: [],
  maxRankEffects: [],
  drops: [],
  totalDrops: 0,
  components: [{ uniqueName: FERRITE, name: "Ferrite", count: 1000, drops: [], totalDrops: 0 }],
  relicRewards: [],
  usedIn: [],
  source: { name: "WFCD warframe-items", ref: "abcdef1234567890", fetchedAt: "2026-12-18T00:00:00.000Z" },
};

const GUIDE: BuildGuide = {
  uniqueName: DUAL,
  itemName: "Sample Dual Pistols",
  kind: "pistol",
  kindLabel: "Secondary",
  principles: ["Sample principle about critical chance."],
  mods: [
    { uniqueName: "/Lotus/Sample/HornetStrike", name: "Hornet Strike", role: "Base damage", effect: "+220% Damage", owned: true },
    { uniqueName: "/Lotus/Sample/Barrel", name: "Barrel Diffusion", role: "Multishot", effect: "+120% Multishot", owned: null },
  ],
  sources: [{ label: "Warframe Wiki: Mods", url: "https://wiki.warframe.com/w/Mods" }],
};

describe("Inventory", () => {
  it("adds an item from the game data and explains that mastery is not ownership", async () => {
    const user = userEvent.setup();
    let inventory = EMPTY_INVENTORY;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/inventory": () => ok(inventory),
      "GET /api/codex/search": () =>
        ok({
          items: [
            { uniqueName: FERRITE, name: "Ferrite", category: "Resources", type: null, detail: null, masteryReq: null, masterable: false, tradable: false, isPrime: false, vaulted: null },
          ],
          total: 1,
        }),
      "PUT /api/inventory/items": (request) => {
        const body = JSON.parse(request.body ?? "{}") as { uniqueName: string; quantity: number };
        const entry = { uniqueName: body.uniqueName, name: "Ferrite", category: "Resources", quantity: body.quantity, updatedAt: "2026-12-24T00:00:00.000Z" };
        inventory = { ...inventory, entries: body.quantity > 0 ? [entry] : [] };
        return ok(body.quantity > 0 ? entry : null);
      },
    });
    renderApp("/inventory");

    expect(await screen.findByText(/120 items with mastery XP/)).toBeTruthy();
    expect(screen.getByText(/does not mean you still have them/)).toBeTruthy();
    expect(screen.getByText(/Nothing recorded yet/)).toBeTruthy();

    await user.type(screen.getByLabelText("Add an item, mod or resource"), "ferr");
    await user.click(await screen.findByRole("button", { name: "Add Ferrite" }));
    const list = await screen.findByRole("list", { name: "Recorded items" });
    expect(within(list).getByRole("link", { name: "Ferrite" })).toBeTruthy();
    expect(api.calls().find((call) => call.method === "PUT")?.body).toBe(JSON.stringify({ uniqueName: FERRITE, quantity: 1 }));

    const input = within(list).getByLabelText("How many Ferrite you have");
    await user.clear(input);
    await user.type(input, "750");
    await user.click(within(list).getByRole("button", { name: "Save how many Ferrite you have" }));
    await waitFor(() => expect(api.calls().filter((call) => call.method === "PUT").at(-1)?.body).toBe(JSON.stringify({ uniqueName: FERRITE, quantity: 750 })));

    await user.click(await screen.findByRole("button", { name: "Remove Ferrite" }));
    expect(await screen.findByText(/Nothing recorded yet/)).toBeTruthy();
  });

  it("asks for game data before tracking anything", async () => {
    mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/inventory": () => ok({ ...EMPTY_INVENTORY, masteredItems: null, gameDataAvailable: false }),
    });
    renderApp("/inventory");
    expect(await screen.findByText("Game data needed")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the Codex" })).toBeTruthy();
  });

  it("shows the crafting plan with totals, ingredients and what is still missing", async () => {
    const user = userEvent.setup();
    let plan = PLAN;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/inventory": () => ok(EMPTY_INVENTORY),
      "GET /api/inventory/crafting": () => ok(plan),
      "PUT /api/inventory/crafting": (request) => {
        const body = JSON.parse(request.body ?? "{}") as { count: number };
        plan = body.count === 0 ? EMPTY_PLAN : plan;
        return ok(plan);
      },
    });
    renderApp("/inventory?tab=crafting");

    expect(await screen.findByText(formatCredits(25000))).toBeTruthy();
    expect(screen.getByText(formatBuildTime(43200))).toBeTruthy();
    const ingredients = screen.getByRole("list", { name: "Ingredients" });
    expect(within(ingredients).getByText("You have 600; 400 more needed")).toBeTruthy();
    expect(within(ingredients).getByText("From: Sample Node (50%)")).toBeTruthy();
    expect(screen.getByText("Sample note about part recipes.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Remove Sample Dual Pistols from the plan" }));
    expect(await screen.findByText(/No crafting targets yet/)).toBeTruthy();
    expect(api.calls().find((call) => call.method === "PUT")?.body).toBe(JSON.stringify({ uniqueName: DUAL, count: 0 }));
  });

  it("formats foundry times", () => {
    expect(formatBuildTime(0)).toBe("none");
    expect(formatBuildTime(1800)).toBe("30 min");
    expect(formatBuildTime(43200)).toBe("12 h");
    expect(formatBuildTime(129600)).toBe("1 d 12 h");
    expect(formatBuildTime(259200)).toBe("3 d");
  });
});

describe("Codex inventory actions and build basics", () => {
  it("shows build basics and adds the item to the crafting plan", async () => {
    const user = userEvent.setup();
    let plan = EMPTY_PLAN;
    const api = mockApi({
      "GET /api/account": () => ok(DISCONNECTED),
      "GET /api/codex/status": () => ok(READY_STATUS),
      "GET /api/codex/search": () => ok({ items: [], total: 0 }),
      "GET /api/codex/item": () => ok(DUAL_DETAIL),
      "GET /api/inventory": () => ok(EMPTY_INVENTORY),
      "GET /api/inventory/crafting": () => ok(plan),
      "PUT /api/inventory/crafting": () => {
        plan = PLAN;
        return ok(plan);
      },
      "GET /api/inventory/build-guide": (request) => ok(request.query.get("id") === DUAL ? GUIDE : null),
    });
    renderApp(codexItemPath(DUAL));

    expect(await screen.findByRole("heading", { name: /Build basics · Secondary/ })).toBeTruthy();
    expect(screen.getByText("Sample principle about critical chance.")).toBeTruthy();
    const mods = screen.getByRole("list", { name: "Core mods" });
    expect(within(mods).getByText("In your inventory")).toBeTruthy();
    expect(within(mods).getByText("Not recorded")).toBeTruthy();

    await user.click(await screen.findByRole("button", { name: "Add Sample Dual Pistols to your crafting plan" }));
    expect(await screen.findByRole("link", { name: /In crafting plan · 1/ })).toBeTruthy();
    expect(api.calls().find((call) => call.method === "PUT")?.body).toBe(JSON.stringify({ uniqueName: DUAL, count: 1 }));
  });
});
