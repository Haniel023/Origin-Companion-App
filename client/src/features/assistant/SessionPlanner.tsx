import { useState, type ReactNode } from "react";
import type { SessionPlan } from "@origin-companion/shared";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session-store";
import { formatMinutes, SESSION_FOCUS_OPTIONS, SESSION_LENGTHS } from "./session-options";
import { useSessionPlan } from "./use-session";

const SEGMENT_COLORS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

/** Pick a length and focus; the server fits ready objectives into it. */
export function SessionPlanner() {
  const { minutes, focus, setMinutes, setFocus } = useSessionStore();
  const plan = useSessionPlan(minutes, focus);
  const focusOption = SESSION_FOCUS_OPTIONS.find((option) => option.value === focus);

  return (
    <div className="space-y-5">
      <div className="space-y-4">
        <OptionGroup label="Session length">
          {SESSION_LENGTHS.map((value) => (
            <OptionButton key={value} pressed={value === minutes} onClick={() => setMinutes(value)}>
              {formatMinutes(value)}
            </OptionButton>
          ))}
        </OptionGroup>
        <OptionGroup label="Focus" description={focusOption?.description}>
          {SESSION_FOCUS_OPTIONS.map((option) => (
            <OptionButton key={option.value} pressed={option.value === focus} onClick={() => setFocus(option.value)}>
              {option.label}
            </OptionButton>
          ))}
        </OptionGroup>
      </div>

      {plan.isPending ? (
        <LoadingState title="Planning your session" />
      ) : plan.isError ? (
        <ErrorState title="Couldn't plan the session" description={plan.error.message} onRetry={() => void plan.refetch()} />
      ) : (
        <PlanView plan={plan.data} updating={plan.isPlaceholderData} />
      )}
    </div>
  );
}

function OptionGroup({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  const id = `session-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="space-y-2">
      <p id={id} className="section-label">
        {label}
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {children}
      </div>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  );
}

function OptionButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center rounded-md border px-3 text-sm transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        pressed
          ? "border-primary/40 bg-primary/15 font-medium text-primary"
          : "border-border bg-muted/40 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function PlanView({ plan, updating }: { plan: SessionPlan; updating: boolean }) {
  // Ticks are for this sitting only; a different plan starts fresh.
  const signature = `${plan.minutes}:${plan.focus}:${plan.steps.map((step) => step.objectiveId).join(",")}`;
  const [done, setDone] = useState<{ signature: string; ids: Set<string> }>({ signature, ids: new Set() });
  const ticked = done.signature === signature ? done.ids : new Set<string>();

  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setDone({ signature, ids: next });
  };

  return (
    <div className={cn("space-y-4 transition-opacity", updating && "opacity-60")} aria-busy={updating}>
      {plan.steps.length === 0 ? (
        <EmptyState title="Nothing to plan" description={plan.notes.at(-1)} />
      ) : (
        <>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>
                <span className="stat-value text-lg text-foreground">{formatMinutes(plan.plannedMinutes)}</span>{" "}
                <span className="text-muted-foreground">planned of {formatMinutes(plan.minutes)}</span>
              </span>
              <span className="text-xs text-muted-foreground" aria-live="polite">
                {ticked.size} of {plan.steps.length} done
              </span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              {plan.steps.map((step, index) => (
                <div
                  key={step.objectiveId}
                  className={cn(SEGMENT_COLORS[index % SEGMENT_COLORS.length], "border-r border-background last:border-r-0", ticked.has(step.objectiveId) && "opacity-40")}
                  style={{ width: `${(step.minutes / plan.minutes) * 100}%` }}
                />
              ))}
            </div>
          </div>

          <ol className="space-y-3" aria-label="Session steps">
            {plan.steps.map((step, index) => {
              const checked = ticked.has(step.objectiveId);
              const checkboxId = `session-step-${step.objectiveId}`;
              return (
                <li key={step.objectiveId} className="rounded-xl border border-border bg-background/40 p-4">
                  <div className="flex gap-3">
                    <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", SEGMENT_COLORS[index % SEGMENT_COLORS.length])} aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
                        <h3 className={cn("font-display text-base leading-tight font-semibold tracking-wide", checked && "text-muted-foreground line-through")}>
                          {step.title}
                        </h3>
                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge status={step.kind === "complete" ? "success" : "info"} label={step.kind === "complete" ? "Finish" : "Time-boxed"} />
                          <span className="stat-value text-base text-foreground">{formatMinutes(step.minutes)}</span>
                        </div>
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-muted-foreground">
                        {step.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                      {step.how.length > 0 && (
                        <ol className="list-decimal space-y-0.5 pl-4 text-sm leading-relaxed">
                          {step.how.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ol>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
                        <label htmlFor={checkboxId} className="inline-flex cursor-pointer items-center gap-2 text-sm">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggle(step.objectiveId)}
                            className="size-4 accent-primary"
                          />
                          Done this session<span className="sr-only">: {step.title}</span>
                        </label>
                        <Link
                          to={`/roadmap?objective=${encodeURIComponent(step.objectiveId)}`}
                          className="inline-flex items-center gap-1 text-sm text-cyan underline-offset-2 hover:underline"
                          aria-label={`Roadmap details for ${step.title}`}
                        >
                          Details
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <ul className="space-y-1 text-xs leading-relaxed text-muted-foreground" aria-label="Planning notes">
        {(plan.steps.length === 0 ? plan.notes.slice(0, -1) : plan.notes).map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>

      {plan.skipped.length > 0 && (
        <details className="rounded-lg border border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm">Left out of this session ({plan.skipped.length})</summary>
          <ul className="divide-y divide-border border-t border-border text-sm" aria-label="Left out of this session">
            {plan.skipped.map((entry) => (
              <li key={entry.objectiveId} className="px-3 py-2">
                <p className="font-medium">{entry.title}</p>
                <p className="text-xs text-muted-foreground">{entry.reason}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
