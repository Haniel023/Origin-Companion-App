import type { CraftNode, CraftPlanView } from "@origin-companion/shared";
import { Link } from "react-router";
import { Minus, Plus, Trash2 } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { codexItemPath, formatChance } from "@/features/codex/codex-labels";
import { formatBuildTime, formatCount, formatCredits } from "./inventory-format";
import { ItemPicker } from "./ItemPicker";
import { QuantityEditor } from "./QuantityEditor";
import { useSetCraftTarget } from "./use-inventory";

function TreeNode({ node }: { node: CraftNode }) {
  return (
    <li className="space-y-1">
      <p>
        <span className="tabular-nums text-muted-foreground">{formatCount(node.count)}×</span> {node.name}
        {!node.leaf && (
          <span className="text-xs text-muted-foreground">
            {" "}
            · {formatCredits(node.credits)} · {formatBuildTime(node.buildSeconds)}
          </span>
        )}
        {node.unknown && <span className="text-xs text-muted-foreground"> · not in the game data</span>}
      </p>
      {node.children.length > 0 && (
        <ul className="space-y-1 border-l border-border pl-4">
          {node.children.map((child, index) => (
            <TreeNode key={`${child.uniqueName}-${index}`} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Items you plan to craft, everything they need, and how that compares with your inventory. */
export function CraftingPlanPanel({ plan }: { plan: CraftPlanView }) {
  const setTarget = useSetCraftTarget();
  const planned = new Map(plan.targets.map((target) => [target.uniqueName, target.count]));

  return (
    <div className="space-y-5 text-sm">
      <ItemPicker
        label="Add something to craft"
        placeholder="Search Warframes, weapons, gear…"
        actionLabel="Plan"
        disabled={setTarget.isPending}
        onPick={(item) => setTarget.mutate({ uniqueName: item.uniqueName, count: (planned.get(item.uniqueName) ?? 0) + 1 })}
      />
      {setTarget.isError && <InlineAlert tone="error">{setTarget.error.message}</InlineAlert>}

      {plan.targets.length === 0 ? (
        <p className="text-muted-foreground">No crafting targets yet. Add one here or from an item&apos;s Codex page.</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-muted-foreground">Credits for every recipe</dt>
              <dd className="stat-value text-xl">{formatCredits(plan.credits)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Longest foundry time</dt>
              <dd className="stat-value text-xl">{formatBuildTime(plan.longestBuildSeconds)}</dd>
            </div>
          </dl>

          <section aria-labelledby="craft-targets-heading" className="space-y-2">
            <h3 id="craft-targets-heading" className="section-label">
              Targets
            </h3>
            <ul className="space-y-2" aria-label="Crafting targets">
              {plan.targets.map((target) => (
                <li key={target.uniqueName} className="rounded-lg border border-border bg-background/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={codexItemPath(target.uniqueName)} className="font-medium hover:text-primary">
                      {target.name}
                    </Link>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Craft one fewer ${target.name}`}
                        disabled={setTarget.isPending}
                        onClick={() => setTarget.mutate({ uniqueName: target.uniqueName, count: target.count - 1 })}
                      >
                        <Minus aria-hidden="true" />
                      </Button>
                      <span className="w-8 text-center tabular-nums" aria-label={`${target.count} planned`}>
                        {target.count}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Craft one more ${target.name}`}
                        disabled={setTarget.isPending || target.count >= 99}
                        onClick={() => setTarget.mutate({ uniqueName: target.uniqueName, count: target.count + 1 })}
                      >
                        <Plus aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${target.name} from the plan`}
                        disabled={setTarget.isPending}
                        onClick={() => setTarget.mutate({ uniqueName: target.uniqueName, count: 0 })}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  {target.tree.leaf ? (
                    <p className="mt-1 text-xs text-muted-foreground">No recipe in the game data: it is bought, traded or rewarded.</p>
                  ) : (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-muted-foreground">Recipe tree</summary>
                      <ul className="mt-2 space-y-1">
                        <TreeNode node={target.tree} />
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="craft-needs-heading" className="space-y-2">
            <h3 id="craft-needs-heading" className="section-label">
              What it all needs
            </h3>
            <ul className="divide-y divide-border" aria-label="Ingredients">
              {plan.requirements.map((entry) => (
                <li key={entry.uniqueName} className="flex flex-wrap items-start justify-between gap-3 py-2">
                  <div className="min-w-0 space-y-0.5">
                    <p>
                      <Link to={codexItemPath(entry.uniqueName)} className="font-medium hover:text-primary">
                        {entry.name}
                      </Link>{" "}
                      <span className="tabular-nums text-muted-foreground">× {formatCount(entry.needed)}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.have === null
                        ? "Not tracked in your inventory"
                        : entry.missing > 0
                          ? `You have ${formatCount(entry.have)}; ${formatCount(entry.missing)} more needed`
                          : `You have ${formatCount(entry.have)}: enough`}
                      {entry.tradable ? " · tradable" : ""}
                    </p>
                    {entry.sources.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        From: {entry.sources.map((source) => `${source.location}${source.chance !== null ? ` (${formatChance(source.chance)})` : ""}`).join("; ")}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.have !== null && entry.missing === 0 && <StatusBadge status="success" label="Enough" />}
                    <QuantityEditor key={`${entry.uniqueName}:${entry.have}`} uniqueName={entry.uniqueName} name={entry.name} quantity={entry.have} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-muted-foreground">
        {plan.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </div>
  );
}
