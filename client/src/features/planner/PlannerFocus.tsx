import type { ObjectiveTrack, PlannerPreferences, TrackSummary } from "@origin-companion/shared";
import { Eye, EyeOff } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useUpdatePlannerPreferences } from "./use-planner";

const MAX_GOALS = 3;

interface PlannerFocusProps {
  preferences: PlannerPreferences;
  tracks: TrackSummary[];
}

/** Focus goals (up to three, in order) and spoiler protection. */
export function PlannerFocus({ preferences, tracks }: PlannerFocusProps) {
  const update = useUpdatePlannerPreferences();
  const { goals, hideSpoilers } = preferences;
  const full = goals.length >= MAX_GOALS;

  const toggleGoal = (track: ObjectiveTrack) =>
    update.mutate({ goals: goals.includes(track) ? goals.filter((goal) => goal !== track) : [...goals, track] });

  return (
    <div className="space-y-5">
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-medium">Goals</legend>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Pick up to three tracks to focus on. The first one counts most. Without goals every track is weighed the same.
        </p>
        <div className="flex flex-wrap gap-2">
          {tracks.map((track) => {
            const index = goals.indexOf(track.track);
            const selected = index >= 0;
            return (
              <button
                key={track.track}
                type="button"
                aria-pressed={selected}
                disabled={update.isPending || (!selected && full)}
                onClick={() => toggleGoal(track.track)}
                className={cn(
                  "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                  selected
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                )}
              >
                {selected && (
                  <span className="stat-value text-[0.7rem]" aria-hidden="true">
                    {index + 1}
                  </span>
                )}
                {track.label}
              </button>
            );
          })}
        </div>
        {full && <p className="text-xs text-muted-foreground">Three goals chosen. Remove one to pick another.</p>}
      </fieldset>

      <div className="space-y-2">
        <p className="text-sm font-medium">Spoiler protection</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {hideSpoilers
            ? "Objectives that reveal story content show a placeholder until you complete them."
            : "All objective text is shown, including late-story content."}
        </p>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={hideSpoilers}
          disabled={update.isPending}
          onClick={() => update.mutate({ hideSpoilers: !hideSpoilers })}
        >
          {hideSpoilers ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {hideSpoilers ? "Spoilers hidden" : "Spoilers shown"}
        </Button>
      </div>

      {update.isError && <InlineAlert tone="error">{update.error.message}</InlineAlert>}
    </div>
  );
}
