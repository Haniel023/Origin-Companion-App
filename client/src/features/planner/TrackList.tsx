import type { PlannedObjective, TrackSummary } from "@origin-companion/shared";
import { ChevronDown } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Progress } from "@/components/ui/progress";
import { percent } from "@/features/progression/progression-labels";
import { cn } from "@/lib/utils";
import { formatEffort, OBJECTIVE_STATUS } from "./planner-labels";

interface TrackListProps {
  tracks: TrackSummary[];
  byId: Map<string, PlannedObjective>;
  goals: string[];
  onSelect: (id: string) => void;
}

/** One expandable card per track, objectives in dependency order. */
export function TrackList({ tracks, byId, goals, onSelect }: TrackListProps) {
  return (
    <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2" aria-label="Tracks">
      {tracks
        .filter((track) => track.total > 0)
        .map((track) => {
          const goalIndex = goals.indexOf(track.track);
          return (
            <li key={track.track} className="min-w-0">
              <details className="group sci-fi-panel rounded-xl border border-border">
                <summary className="flex cursor-pointer list-none flex-col gap-2 p-4 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-display text-base font-semibold tracking-wide">{track.label}</span>
                      {goalIndex >= 0 && (
                        <span className="shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[0.65rem] font-medium text-primary">
                          Goal {goalIndex + 1}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="stat-value text-sm text-foreground">
                        {track.completed} / {track.total}
                      </span>
                      <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </span>
                  <Progress
                    value={percent(track.completed, track.total)}
                    aria-label={`${track.label}: ${track.completed} of ${track.total} objectives done`}
                  />
                  <span className="text-xs text-muted-foreground">
                    {track.actionable} ready · {track.blocked} blocked
                  </span>
                </summary>
                <ol className="divide-y divide-border border-t border-border" aria-label={`${track.label} objectives`}>
                  {track.objectives.map((id) => {
                    const objective = byId.get(id);
                    if (!objective) return null;
                    const status = OBJECTIVE_STATUS[objective.status];
                    return (
                      <li key={id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm">
                        <div className="min-w-0 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => onSelect(id)}
                            className={cn(
                              "rounded-sm text-left font-medium underline-offset-2 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
                              objective.status === "completed" && "text-muted-foreground"
                            )}
                          >
                            {objective.title}
                          </button>
                          <p className="text-xs text-muted-foreground">
                            {objective.status === "blocked"
                              ? objective.explanation.join(" ")
                              : `${formatEffort(objective.effort)} · impact ${objective.impact}/10`}
                          </p>
                        </div>
                        <StatusBadge status={status.badge} label={status.label} className="shrink-0" />
                      </li>
                    );
                  })}
                </ol>
              </details>
            </li>
          );
        })}
    </ul>
  );
}
