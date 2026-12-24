import { ArrowRight, Clock, Target } from "lucide-react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatEffort } from "./planner-labels";
import { useRoadmap } from "./use-planner";

/** The top recommendation from the roadmap, for the Overview. */
export function NextObjectivePanel() {
  const roadmap = useRoadmap();
  const topId = roadmap.data?.recommended[0];
  const top = topId ? roadmap.data?.objectives.find((objective) => objective.id === topId) : undefined;

  return (
    <Card className="sci-fi-panel gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Target className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>
        {top && <StatusBadge status="info" label={`Score ${top.score}`} />}
      </div>

      <div className="space-y-1">
        <h3 id="next-objective-heading" className="section-label">
          Next objective
        </h3>
        {roadmap.isPending ? (
          <div className="space-y-2" role="status" aria-label="Loading next objective">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : roadmap.isError ? (
          <p className="text-sm text-destructive">Couldn't load the roadmap: {roadmap.error.message}</p>
        ) : top ? (
          <>
            <p className="font-display text-lg leading-tight font-semibold tracking-wide">{top.title}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">{top.why}</p>
            <p className="flex items-center gap-1 pt-1 text-xs text-muted-foreground">
              <Clock className="size-3.5" aria-hidden="true" />
              {formatEffort(top.effort)} (estimate)
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing is ready right now. The roadmap shows what is blocked.</p>
        )}
      </div>

      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link to={top ? `/roadmap?objective=${encodeURIComponent(top.id)}` : "/roadmap"}>
          {top ? "Why and how" : "Open the roadmap"}
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </Card>
  );
}
