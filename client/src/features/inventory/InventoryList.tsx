import type { InventoryView } from "@origin-companion/shared";
import { Link } from "react-router";
import { Trash2 } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { categoryLabel, codexItemPath } from "@/features/codex/codex-labels";
import { formatNumber } from "@/utils/format";
import { ItemPicker } from "./ItemPicker";
import { QuantityEditor } from "./QuantityEditor";
import { useSetInventoryItem } from "./use-inventory";

/** What you recorded, with an honest note about what the profile can and cannot show. */
export function InventoryList({ view }: { view: InventoryView }) {
  const save = useSetInventoryItem();
  const tracked = new Set(view.entries.map((entry) => entry.uniqueName));

  return (
    <div className="space-y-4 text-sm">
      <InlineAlert tone="info" title="Recorded by you">
        Warframe&apos;s public profile does not list what you own, so this inventory holds only what you enter here.
        {view.masteredItems !== null &&
          ` Your last profile sync shows ${formatNumber(view.masteredItems)} items with mastery XP: you used them at some point, which does not mean you still have them.`}
      </InlineAlert>

      <ItemPicker
        label="Add an item, mod or resource"
        placeholder="Search the game data…"
        actionLabel="Add"
        disabled={save.isPending}
        onPick={(item) => {
          if (!tracked.has(item.uniqueName)) save.mutate({ uniqueName: item.uniqueName, quantity: 1 });
        }}
      />
      {save.isError && <InlineAlert tone="error">{save.error.message}</InlineAlert>}

      {view.entries.length === 0 ? (
        <p className="text-muted-foreground">Nothing recorded yet. Add resources you are saving up or mods you own to compare with crafting plans and build basics.</p>
      ) : (
        <ul className="divide-y divide-border" aria-label="Recorded items">
          {view.entries.map((entry) => (
            <li key={entry.uniqueName} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <Link to={codexItemPath(entry.uniqueName)} className="block truncate font-medium hover:text-primary">
                  {entry.name}
                </Link>
                <p className="text-xs text-muted-foreground">{entry.category ? categoryLabel(entry.category) : "Not in the game data"}</p>
              </div>
              <div className="flex items-center gap-1">
                <QuantityEditor key={`${entry.uniqueName}:${entry.quantity}`} uniqueName={entry.uniqueName} name={entry.name} quantity={entry.quantity} />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${entry.name}`}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ uniqueName: entry.uniqueName, quantity: 0 })}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
