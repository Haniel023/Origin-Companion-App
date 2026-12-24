import type { ReactNode } from "react";
import type { ConditionResult, ObjectiveTrack, PlannedObjective } from "@origin-companion/shared";
import { CheckCircle2, CircleHelp, ExternalLink, XCircle } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EVIDENCE_LABEL } from "@/features/progression/progression-labels";
import { cn } from "@/lib/utils";
import { ObjectiveActions } from "./ObjectiveActions";
import { CONDITION_STATE, FACTOR_LABEL, formatEffort, OBJECTIVE_STATUS } from "./planner-labels";

interface ObjectiveDialogProps {
  objective: PlannedObjective | null;
  byId: Map<string, PlannedObjective>;
  trackLabels: Map<ObjectiveTrack, string>;
  onSelect: (id: string | null) => void;
}

const STATE_ICON = { met: CheckCircle2, unmet: XCircle, unknown: CircleHelp };

/** Full detail for one objective: why, how, requirements, score drivers, alternatives and sources. */
export function ObjectiveDialog({ objective, byId, trackLabels, onSelect }: ObjectiveDialogProps) {
  return (
    <Dialog open={objective !== null} onOpenChange={(open) => !open && onSelect(null)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        {objective && <ObjectiveDetail objective={objective} byId={byId} trackLabels={trackLabels} onSelect={onSelect} />}
      </DialogContent>
    </Dialog>
  );
}

function ObjectiveDetail({ objective, byId, trackLabels, onSelect }: ObjectiveDialogProps & { objective: PlannedObjective }) {
  const status = OBJECTIVE_STATUS[objective.status];

  return (
    <div className="min-w-0 space-y-5">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status.badge} label={status.label} />
          {objective.tracks.map((track) => (
            <Badge key={track} variant="outline" className="text-muted-foreground">
              {trackLabels.get(track) ?? track}
            </Badge>
          ))}
          {objective.generated && (
            <Badge variant="outline" className="text-muted-foreground">
              From your data
            </Badge>
          )}
        </div>
        <DialogTitle className="font-display text-2xl tracking-wide">{objective.title}</DialogTitle>
        <DialogDescription className="leading-relaxed">{objective.why}</DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <Fact label="Estimated effort" value={formatEffort(objective.effort)} />
        <Fact label="Impact" value={`${objective.impact} / 10`} />
        <Fact label="Score" value={objective.score === null ? "—" : `${objective.score} / 100`} />
      </dl>

      {objective.how.length > 0 && (
        <Section title="How">
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            {objective.how.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="Requirements">
        {objective.prerequisites.length === 0 ? (
          <p className="text-sm text-muted-foreground">None.</p>
        ) : (
          <ul className="space-y-2" aria-label="Requirements">
            {objective.prerequisites.map((condition, index) => (
              <ConditionRow key={`${condition.label}-${index}`} condition={condition} byId={byId} onSelect={onSelect} />
            ))}
          </ul>
        )}
      </Section>

      <Section title="Done when">
        <ul aria-label="Completion">
          <ConditionRow condition={objective.completion} byId={byId} onSelect={onSelect} />
        </ul>
      </Section>

      {objective.explanation.length > 0 && (
        <Section title={objective.status === "actionable" ? "Why it ranks here" : "Status"}>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
            {objective.explanation.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Section>
      )}

      {objective.drivers.length > 0 && (
        <Section title="Score breakdown">
          <table className="w-full text-sm">
            <caption className="sr-only">Score breakdown for {objective.title}</caption>
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="pb-1 font-medium">Factor</th>
                <th scope="col" className="pb-1 text-right font-medium">Value</th>
                <th scope="col" className="pb-1 text-right font-medium">Weight</th>
                <th scope="col" className="pb-1 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {objective.drivers.map((driver) => (
                <tr key={driver.factor} className="border-t border-border">
                  <th scope="row" className="py-1 text-left font-normal">{FACTOR_LABEL[driver.factor]}</th>
                  <td className="py-1 text-right">{driver.value}</td>
                  <td className="py-1 text-right">× {driver.weight}</td>
                  <td className="py-1 text-right">{driver.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {objective.alternatives.length > 0 && (
        <Section title="Ways to get it">
          <ul className="space-y-2 text-sm">
            {objective.alternatives.map((alternative) => (
              <li key={alternative.label} className="rounded-lg border border-border p-3">
                <p className="font-medium">
                  {alternative.label}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    ({alternative.kind === "farm" ? "farm" : alternative.kind === "trade" ? "trade" : "other"})
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">{alternative.detail}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {objective.unlocks.length > 0 && (
        <Section title="Unlocks">
          <ul className="flex flex-wrap gap-2">
            {objective.unlocks.map((id) => (
              <li key={id}>
                <ObjectiveLink id={id} byId={byId} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {objective.sources.length > 0 && (
        <Section title="Sources">
          <ul className="space-y-1 text-sm">
            {objective.sources.map((source) => (
              <li key={source.label}>
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan underline-offset-2 hover:underline"
                  >
                    {source.label}
                    <ExternalLink className="size-3" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : (
                  source.label
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Requirements change between game updates; check the source before committing time.</p>
        </Section>
      )}

      <ObjectiveActions objective={objective} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="section-label">{title}</h3>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="stat-value mt-1 text-base text-foreground">{value}</dd>
    </div>
  );
}

export function ConditionRow({
  condition,
  byId,
  onSelect,
}: {
  condition: ConditionResult;
  byId: Map<string, PlannedObjective>;
  onSelect: (id: string | null) => void;
}) {
  const state = CONDITION_STATE[condition.state];
  const Icon = STATE_ICON[condition.state];

  return (
    <li className="flex gap-2.5 text-sm">
      <Icon className={cn("mt-0.5 size-4 shrink-0", state.className)} aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        <p>
          <span className="sr-only">{state.label}: </span>
          {condition.objectiveId && byId.has(condition.objectiveId) ? (
            <ObjectiveLink id={condition.objectiveId} byId={byId} onSelect={onSelect} label={condition.label} />
          ) : (
            condition.label
          )}
        </p>
        <p className="text-xs text-muted-foreground">
          {state.label} · {EVIDENCE_LABEL[condition.evidence]}
          {condition.detail && ` · ${condition.detail}`}
        </p>
      </div>
    </li>
  );
}

function ObjectiveLink({
  id,
  byId,
  onSelect,
  label,
}: {
  id: string;
  byId: Map<string, PlannedObjective>;
  onSelect: (id: string | null) => void;
  label?: string;
}) {
  const target = byId.get(id);
  if (!target) return <span>{label ?? id}</span>;
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className="rounded-sm text-left text-cyan underline-offset-2 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {label ?? target.title}
    </button>
  );
}
