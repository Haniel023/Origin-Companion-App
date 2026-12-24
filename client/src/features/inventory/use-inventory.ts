import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { CraftTargetUpdate, InventoryUpdate } from "@origin-companion/shared";

import { getBuildGuide, getCraftPlan, getInventory, setCraftTarget, setInventoryItem } from "./inventory-api";

export const inventoryKeys = {
  all: ["inventory"] as const,
  items: ["inventory", "items"] as const,
  crafting: ["inventory", "crafting"] as const,
  guide: (uniqueName: string) => ["inventory", "guide", uniqueName] as const,
};

export function useInventory() {
  return useQuery({ queryKey: inventoryKeys.items, queryFn: getInventory });
}

export function useSetInventoryItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: InventoryUpdate) => setInventoryItem(update),
    onSuccess: () => {
      // Quantities feed the crafting plan and the owned marks in build basics.
      void queryClient.invalidateQueries({ queryKey: inventoryKeys.all });
    },
  });
}

export function useCraftPlan() {
  return useQuery({ queryKey: inventoryKeys.crafting, queryFn: getCraftPlan });
}

export function useSetCraftTarget() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: CraftTargetUpdate) => setCraftTarget(update),
    onSuccess: (plan) => queryClient.setQueryData(inventoryKeys.crafting, plan),
  });
}

export function useBuildGuide(uniqueName: string, enabled: boolean) {
  return useQuery({
    queryKey: inventoryKeys.guide(uniqueName),
    queryFn: () => getBuildGuide(uniqueName),
    enabled,
    staleTime: 5 * 60_000,
  });
}
