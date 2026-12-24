import type { BuildGuide, CraftPlanView, CraftTargetUpdate, InventoryEntry, InventoryUpdate, InventoryView } from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";

export const getInventory = () => apiGet<InventoryView>("/api/inventory");

export const setInventoryItem = (update: InventoryUpdate) => apiSend<InventoryEntry | null>("PUT", "/api/inventory/items", update);

export const getCraftPlan = () => apiGet<CraftPlanView>("/api/inventory/crafting");

export const setCraftTarget = (update: CraftTargetUpdate) => apiSend<CraftPlanView>("PUT", "/api/inventory/crafting", update);

export const getBuildGuide = (uniqueName: string) =>
  apiGet<BuildGuide | null>(`/api/inventory/build-guide?${new URLSearchParams({ id: uniqueName }).toString()}`);
