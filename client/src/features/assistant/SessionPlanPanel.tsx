import { ArrowRight, CalendarClock } from "lucide-react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionStore } from "@/stores/session-store";
import { formatMinutes, SESSION_FOCUS_OPTIONS } from "./session-options";
import { useSessionPlan } from "./use-session";

/** The session plan for the saved length and focus, for the Overview. */
export function SessionPlanPanel() {
  const { minutes, focus } = useSessionStore();
  const plan = useSessionPlan(minutes, focus);
  const focusLabel = SESSION_FOCUS_OPTIONS.find((option) => option.value === focus)?.label ?? focus;

  return (
    <Card className="sci-fi-panel gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cyan/10 text-cyan">
          <CalendarClock className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>
        <StatusBadge status="neutral" label={`${formatMinutes(minutes)} · ${focusLabel}`} />
      </div>

      <div className="space-y-1.5">
        <h3 className="section-label">Session plan</h3>
        {plan.isPending ? (
          <div className="space-y-2" role="status" aria-label="Loading session plan">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : plan.isError ? (
          <p className="text-sm text-destructive">Couldn't plan a session: {plan.error.message}</p>
        ) : plan.data.steps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing fits right now.</p>
        ) : (
          <ol className="space-y-1 text-sm" aria-label="Planned steps">
            {plan.data.steps.map((step) => (
              <li key={step.objectiveId} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">{step.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatMinutes(step.minutes)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link to="/assistant">
          Plan a session
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </Card>
  );
}
