import { Link } from "react-router";
import { Hammer, Package } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCount } from "./inventory-format";
import { useCraftPlan, useInventory, useSetCraftTarget, useSetInventoryItem } from "./use-inventory";

interface CodexInventoryActionsProps {
  uniqueName: string;
  name: string;
  /** True when the game data lists a recipe for the item. */
  craftable: boolean;
}

/** Buttons on a Codex entry that add it to your inventory or crafting plan. */
export function CodexInventoryActions({ uniqueName, name, craftable }: CodexInventoryActionsProps) {
  const inventory = useInventory();
  const plan = useCraftPlan();
  const track = useSetInventoryItem();
  const craft = useSetCraftTarget();

  const recorded = inventory.data?.entries.find((entry) => entry.uniqueName === uniqueName) ?? null;
  const planned = plan.data?.targets.find((target) => target.uniqueName === uniqueName) ?? null;
  const error = track.error ?? craft.error;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {recorded ? (
          <Button asChild variant="outline" size="sm">
            <Link to="/inventory">
              <Package aria-hidden="true" />
              In your inventory · {formatCount(recorded.quantity)}
            </Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={!inventory.isSuccess || track.isPending}
            onClick={() => track.mutate({ uniqueName, quantity: 1 })}
            aria-label={`Track ${name} in your inventory`}
          >
            <Package aria-hidden="true" />
            Track in inventory
          </Button>
        )}
        {craftable &&
          (planned ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/inventory?tab=crafting">
                <Hammer aria-hidden="true" />
                In crafting plan · {planned.count}
              </Link>
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={!plan.isSuccess || craft.isPending}
              onClick={() => craft.mutate({ uniqueName, count: 1 })}
              aria-label={`Add ${name} to your crafting plan`}
            >
              <Hammer aria-hidden="true" />
              Add to crafting plan
            </Button>
          ))}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error.message}
        </p>
      )}
    </div>
  );
}
