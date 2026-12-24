import type { ObjectiveTrack, PlannedObjective } from "@origin-companion/shared";
import { Clock, Info } from "lucide-react";

import { EmptyState } from "@/components/feedback/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ObjectiveActions } from "./ObjectiveActions";
import { formatEffort } from "./planner-labels";

interface RecommendedListProps {
  objectives: PlannedObjective[];
  trackLabels: Map<ObjectiveTrack, string>;
  onSelect: (id: string) => void;
}

/** The top actionable objectives, with the main reasons for their rank. */
export function RecommendedList({ objectives, trackLabels, onSelect }: RecommendedListProps) {
  if (objectives.length === 0) {
    return (
      <EmptyState
        title="Nothing ready right now"
        description="Every objective is done, dismissed or waiting on a requirement. Check the tracks below for what is blocked."
      />
    );
  }

  return (
    <ol className="space-y-3" aria-label="Recommended objectives">
      {objectives.map((objective, index) => {
        const value = (factor: string) => objective.drivers.find((driver) => driver.factor === factor)?.value ?? 0;
        const ready = value("readiness") === 10;
        return (
          <li key={objective.id} className="rounded-xl border border-border bg-background/40 p-4">
            <div className="flex gap-3 sm:gap-4">
              <span className="stat-value w-6 shrink-0 text-2xl text-primary" aria-hidden="true">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-display text-lg leading-tight font-semibold tracking-wide">
                      <span className="sr-only">{index + 1}. </span>
                      {objective.title}
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {objective.tracks.map((track) => (
                        <Badge key={track} variant="outline" className="text-[0.7rem] text-muted-foreground">
                          {trackLabels.get(track) ?? track}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-baseline gap-1.5 sm:flex-col sm:items-end sm:gap-0">
                    <span className="stat-value text-xl text-foreground">{objective.score}</span>
                    <span className="text-xs text-muted-foreground">score / 100</span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-foreground/90">{objective.why}</p>

                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" aria-hidden="true" />
                    {formatEffort(objective.effort)} (estimate)
                  </span>
                  <span>{ready ? "Requirements met" : "Some requirements unconfirmed"}</span>
                  {value("goal") >= 7 && <span className="text-primary">Matches your goals</span>}
                </p>

                <div className="flex flex-wrap items-start gap-2">
                  <Button variant="outline" size="sm" onClick={() => onSelect(objective.id)} aria-label={`Details for ${objective.title}`}>
                    <Info aria-hidden="true" />
                    Details
                  </Button>
                  <ObjectiveActions objective={objective} />
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
