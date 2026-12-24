import { useSearchParams } from "react-router";

import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CraftingPlanPanel } from "@/features/inventory/CraftingPlanPanel";
import { InventoryList } from "@/features/inventory/InventoryList";
import { useCraftPlan, useInventory } from "@/features/inventory/use-inventory";
import { GameDataRequired } from "@/features/progression/SourcesNotice";
import { getNavItem } from "@/layouts/navigation";

export default function InventoryPage() {
  const nav = getNavItem("inventory");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "crafting" ? "crafting" : "items";
  const changeTab = (value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "crafting") next.set("tab", "crafting");
        else next.delete("tab");
        return next;
      },
      { replace: true }
    );

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Knowledge & Tools" title="Inventory" description={nav.description} />

      <Tabs value={tab} onValueChange={changeTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="items">Items</TabsTrigger>
          <TabsTrigger value="crafting">Crafting plan</TabsTrigger>
        </TabsList>
        <TabsContent value="items">
          <ItemsTab />
        </TabsContent>
        <TabsContent value="crafting">
          <CraftingTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ItemsTab() {
  const inventory = useInventory();
  if (inventory.isPending) return <LoadingState title="Loading your inventory" />;
  if (inventory.isError) {
    return <ErrorState title="Couldn't load the inventory" description={inventory.error.message} onRetry={() => void inventory.refetch()} />;
  }
  if (!inventory.data.gameDataAvailable) return <GameDataRequired what="Item names and recipes" />;
  return (
    <Card className="sci-fi-panel">
      <CardHeader>
        <CardTitle className="font-display text-lg tracking-wide">
          <h2>What you have</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <InventoryList view={inventory.data} />
      </CardContent>
    </Card>
  );
}

function CraftingTab() {
  const plan = useCraftPlan();
  if (plan.isPending) return <LoadingState title="Loading the crafting plan" />;
  if (plan.isError) {
    return <ErrorState title="Couldn't load the crafting plan" description={plan.error.message} onRetry={() => void plan.refetch()} />;
  }
  if (!plan.data.gameDataAvailable) return <GameDataRequired what="Recipes" />;
  return (
    <Card className="sci-fi-panel">
      <CardHeader>
        <CardTitle className="font-display text-lg tracking-wide">
          <h2>Crafting plan</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <CraftingPlanPanel plan={plan.data} />
      </CardContent>
    </Card>
  );
}
