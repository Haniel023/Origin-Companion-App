import { useState, type ReactNode } from "react";
import type { PlannedObjective, RoadmapView } from "@origin-companion/shared";
import { ArrowRight, Clock } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { EmptyState } from "@/components/feedback/EmptyState";
import { Badge } from "@/components/ui/badge";
import { ObjectiveActions } from "@/features/planner/ObjectiveActions";
import { ConditionRow } from "@/features/planner/ObjectiveDialog";
import { formatEffort } from "@/features/planner/planner-labels";

const OTHER_OPTIONS = 4;

/** The next step explained: what, why, how, what it needs and other ways to get there. */
export function GuidedObjective({ view }: { view: RoadmapView }) {
  const navigate = useNavigate();
  const byId = new Map(view.objectives.map((objective) => [objective.id, objective]));
  const recommended = view.recommended.map((id) => byId.get(id)).filter((entry): entry is PlannedObjective => Boolean(entry));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const current = recommended.find((entry) => entry.id === chosenId) ?? recommended[0];
  const trackLabels = new Map(view.tracks.map((track) => [track.track, track.label]));

  if (!current) {
    return (
      <EmptyState
        title="Nothing is ready right now"
        description="Every objective is done, dismissed or waiting on a requirement. The Roadmap shows what is blocked and why."
      />
    );
  }

  const others = recommended.filter((entry) => entry.id !== current.id).slice(0, OTHER_OPTIONS);
  const openOnRoadmap = (id: string | null) => {
    if (id) navigate(`/roadmap?objective=${encodeURIComponent(id)}`);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {current.tracks.map((track) => (
            <Badge key={track} variant="outline" className="text-muted-foreground">
              {trackLabels.get(track) ?? track}
            </Badge>
          ))}
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="size-3.5" aria-hidden="true" />
            {formatEffort(current.effort)} (estimate)
          </span>
        </div>
        <h3 className="font-display text-2xl leading-tight font-bold tracking-wide">{current.title}</h3>
      </div>

      <Block title="Why">
        <p className="text-sm leading-relaxed">{current.why}</p>
        {current.explanation.length > 0 && (
          <p className="text-xs leading-relaxed text-muted-foreground">{current.explanation.join(" ")}</p>
        )}
      </Block>

      {current.how.length > 0 && (
        <Block title="How">
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            {current.how.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Block>
      )}

      <Block title="What it needs">
        {current.prerequisites.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing; you can start now.</p>
        ) : (
          <ul className="space-y-2" aria-label="What it needs">
            {current.prerequisites.map((condition, index) => (
              <ConditionRow key={`${condition.label}-${index}`} condition={condition} byId={byId} onSelect={openOnRoadmap} />
            ))}
          </ul>
        )}
      </Block>

      {current.alternatives.length > 0 && (
        <Block title="Ways to get it">
          <ul className="grid gap-2 sm:grid-cols-2">
            {current.alternatives.map((alternative) => (
              <li key={alternative.label} className="rounded-lg border border-border p-3 text-sm">
                <p className="font-medium">
                  {alternative.kind === "farm" ? "Farm: " : alternative.kind === "trade" ? "Trade: " : ""}
                  {alternative.label}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">{alternative.detail}</p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title="Done when">
        <ul aria-label="Done when">
          <ConditionRow condition={current.completion} byId={byId} onSelect={openOnRoadmap} />
        </ul>
      </Block>

      <div className="flex flex-wrap items-start gap-2">
        <ObjectiveActions objective={current} />
        <Link
          to={`/roadmap?objective=${encodeURIComponent(current.id)}`}
          className="inline-flex h-8 items-center gap-1 px-2 text-sm text-cyan underline-offset-2 hover:underline"
        >
          Score and sources
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {others.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <p className="section-label">Other options</p>
          <ul className="space-y-1.5" aria-label="Other options">
            {others.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => setChosenId(entry.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="min-w-0">{entry.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatEffort(entry.effort)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h4 className="section-label">{title}</h4>
      {children}
    </section>
  );
}
