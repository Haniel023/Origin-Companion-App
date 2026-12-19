import type { ManualNodeStatus, StarChartNode, StarChartRegion } from "@origin-companion/shared";
import { ChevronDown } from "lucide-react";

import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Progress } from "@/components/ui/progress";
import { formatNumber } from "@/utils/format";
import { EVIDENCE_LABEL, NODE_STATUS, percent } from "./progression-labels";
import { useSetManualProgress } from "./use-progression";

export type ChartMode = "normal" | "steelPath";

function nodeLine(node: StarChartNode): string {
  return [node.missionType, node.faction, node.enemyLevel ? `level ${node.enemyLevel}` : null].filter(Boolean).join(" · ");
}

/** Regions as expandable cards, with per-node manual corrections for the chosen mode. */
export function StarChartRegions({ regions, mode }: { regions: StarChartRegion[]; mode: ChartMode }) {
  const setManual = useSetManualProgress();
  const kind = mode === "normal" ? "node" : "node-steel-path";
  const modeLabel = mode === "normal" ? "normal" : "Steel Path";

  return (
    <div className="space-y-3">
      {setManual.isError && <InlineAlert tone="error">{setManual.error.message}</InlineAlert>}
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2" aria-label={`Regions (${modeLabel})`}>
        {regions.map((region) => {
          const counts = region[mode];
          return (
            <li key={region.name} className="min-w-0">
              <details className="group sci-fi-panel rounded-xl border border-border">
                <summary className="flex cursor-pointer list-none flex-col gap-2 p-4 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-base font-semibold tracking-wide">{region.name}</span>
                    <span className="flex items-center gap-2">
                      <span className="stat-value text-sm text-foreground">
                        {formatNumber(counts.complete)} / {formatNumber(counts.total)}
                      </span>
                      <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </span>
                  <Progress
                    value={percent(counts.complete, counts.total)}
                    aria-label={`${region.name}: ${counts.complete} of ${counts.total} ${modeLabel} nodes complete`}
                  />
                </summary>
                <ul className="divide-y divide-border border-t border-border" aria-label={`${region.name} nodes`}>
                  {region.nodes.map((node) => {
                    const progress = node[mode];
                    const id = `${kind}-${node.tag}`;
                    return (
                      <li key={node.tag} className="flex flex-col gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{node.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {nodeLine(node) || "Mission details not in the game data"}
                            {progress.completes !== null && progress.completes > 0 && ` · ${formatNumber(progress.completes)} completions`}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <StatusBadge status={NODE_STATUS[progress.status].badge} label={NODE_STATUS[progress.status].label} />
                          <label className="sr-only" htmlFor={id}>
                            Correction for {node.name} ({modeLabel})
                          </label>
                          <NativeSelect
                            id={id}
                            value={progress.manual ?? ""}
                            disabled={setManual.isPending}
                            title={EVIDENCE_LABEL[progress.evidence]}
                            onChange={(event) =>
                              setManual.mutate({
                                kind,
                                key: node.tag,
                                status: (event.target.value || null) as ManualNodeStatus | null,
                              })
                            }
                            className="h-8 text-xs"
                          >
                            <option value="">Use profile evidence</option>
                            <option value="complete">Mark complete</option>
                            <option value="incomplete">Mark incomplete</option>
                          </NativeSelect>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
