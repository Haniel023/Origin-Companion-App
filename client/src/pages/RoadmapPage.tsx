import { useMemo } from "react";
import type { ObjectiveTrack, PlannedObjective, RoadmapView } from "@origin-companion/shared";
import { Link, useSearchParams } from "react-router";
import { Ban, CheckCircle2, ListChecks, Lock } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState } from "@/components/feedback/ErrorState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ObjectiveActions } from "@/features/planner/ObjectiveActions";
import { ObjectiveDialog } from "@/features/planner/ObjectiveDialog";
import { FACTOR_LABEL } from "@/features/planner/planner-labels";
import { PlannerFocus } from "@/features/planner/PlannerFocus";
import { RecommendedList } from "@/features/planner/RecommendedList";
import { TrackList } from "@/features/planner/TrackList";
import { useRoadmap } from "@/features/planner/use-planner";
import { VerificationTasks } from "@/features/planner/VerificationTasks";
import { SourcesLine } from "@/features/progression/SourcesNotice";
import { getNavItem } from "@/layouts/navigation";

export default function RoadmapPage() {
  const item = getNavItem("roadmap");
  const roadmap = useRoadmap();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Command Center" title="Roadmap" description={item.description} />

      {roadmap.isPending ? (
        <LoadingState title="Building your roadmap" />
      ) : roadmap.isError ? (
        <ErrorState title="Couldn't build the roadmap" description={roadmap.error.message} onRetry={() => void roadmap.refetch()} />
      ) : (
        <RoadmapContent view={roadmap.data} />
      )}
    </div>
  );
}

function RoadmapContent({ view }: { view: RoadmapView }) {
  const [params, setParams] = useSearchParams();
  const byId = useMemo(() => new Map(view.objectives.map((objective) => [objective.id, objective])), [view.objectives]);
  const trackLabels = useMemo(
    () => new Map<ObjectiveTrack, string>(view.tracks.map((track) => [track.track, track.label])),
    [view.tracks]
  );

  const selectedId = params.get("objective");
  const selected = selectedId ? (byId.get(selectedId) ?? null) : null;
  const select = (id: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set("objective", id);
        else next.delete("objective");
        return next;
      },
      { replace: id === null }
    );

  const recommended = view.recommended.map((id) => byId.get(id)).filter((entry): entry is PlannedObjective => Boolean(entry));
  const dismissed = view.objectives.filter((objective) => objective.status === "dismissed");
  const count = (status: PlannedObjective["status"]) => view.objectives.filter((objective) => objective.status === status).length;

  return (
    <>
      <SourcesLine sources={view.sources} />
      {!view.sources.gameDataAvailable && (
        <InlineAlert tone="info" title="Game data not downloaded">
          Quest and Star Chart requirements need the community game data, so they show as unknown for now.{" "}
          <Link to="/codex" className="underline underline-offset-2">
            Download it in the Codex
          </Link>
          .
        </InlineAlert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Ready" value={count("actionable")} description="Requirements met or unconfirmed" icon={ListChecks} accent="cyan" />
        <StatCard title="Blocked" value={count("blocked")} description="Waiting on a requirement" icon={Lock} accent="warning" />
        <StatCard title="Done" value={count("completed")} description="From your profile or your marks" icon={CheckCircle2} accent="success" />
        <StatCard title="Dismissed" value={dismissed.length} description="Hidden from recommendations" icon={Ban} accent="neutral" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="sci-fi-panel min-w-0">
          <CardHeader>
            <CardTitle className="font-display text-lg tracking-wide">
              <h2>Recommended next</h2>
            </CardTitle>
            <CardDescription>
              The highest-scoring objectives you can start now. Scores follow fixed rules from your data and goals.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RecommendedList objectives={recommended} trackLabels={trackLabels} onSelect={select} />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 content-start gap-4">
          <Card className="sci-fi-panel">
            <CardHeader>
              <CardTitle className="font-display text-lg tracking-wide">
                <h2>Focus</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <PlannerFocus preferences={view.preferences} tracks={view.tracks} />
            </CardContent>
          </Card>

          <Card className="sci-fi-panel">
            <CardHeader>
              <CardTitle className="font-display text-lg tracking-wide">
                <h2>To verify</h2>
              </CardTitle>
              <CardDescription>Unknown requirements lower readiness. Confirming them sharpens the ranking.</CardDescription>
            </CardHeader>
            <CardContent>
              <VerificationTasks tasks={view.verificationTasks} byId={byId} onSelect={select} />
            </CardContent>
          </Card>
        </div>
      </div>

      <section aria-labelledby="tracks-heading" className="space-y-3">
        <div className="space-y-1">
          <h2 id="tracks-heading" className="font-display text-xl font-semibold tracking-wide">
            Tracks
          </h2>
          <p className="text-sm text-muted-foreground">
            Progress in parallel. Within each track, requirements come before what they unlock.
          </p>
        </div>
        <TrackList tracks={view.tracks} byId={byId} goals={view.preferences.goals} onSelect={select} />
      </section>

      {dismissed.length > 0 && (
        <details className="sci-fi-panel rounded-xl border border-border">
          <summary className="cursor-pointer p-4 font-display text-base font-semibold tracking-wide">
            Dismissed objectives ({dismissed.length})
          </summary>
          <ul className="divide-y divide-border border-t border-border" aria-label="Dismissed objectives">
            {dismissed.map((objective) => (
              <li key={objective.id} className="flex flex-col gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0">{objective.title}</span>
                <ObjectiveActions objective={objective} className="shrink-0" />
              </li>
            ))}
          </ul>
        </details>
      )}

      <Card className="sci-fi-panel">
        <CardHeader>
          <CardTitle className="font-display text-lg tracking-wide">
            <h2>How ranking works</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
            <li>
              Score (0–100) ={" "}
              {Object.entries(view.weights)
                .map(([factor, weight]) => `${FACTOR_LABEL[factor as keyof typeof view.weights]} × ${weight}`)
                .join(" + ")}
              , each factor rated 0–10. These weights are a starting proposal, not a tested formula.
            </li>
            <li>Requirements are checked first. Anything with a requirement that is not met is blocked, not ranked.</li>
            <li>Unknown is not the same as not done: unknown requirements count half toward readiness.</li>
            <li>Effort is a rough range for a typical player, not a promise. Ties are broken by impact, then by name.</li>
            <li>
              Objectives come from a small, curated list plus a few built from your data. Game requirements change; each
              objective links its sources.
            </li>
          </ul>
        </CardContent>
      </Card>

      <ObjectiveDialog objective={selected} byId={byId} trackLabels={trackLabels} onSelect={select} />
    </>
  );
}
