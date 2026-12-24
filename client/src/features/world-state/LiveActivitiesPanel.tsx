import { ArrowRight, Radar } from "lucide-react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import { useWorldState } from "./use-world-state";
import { WorldHighlights } from "./WorldHighlights";

/** The top world state highlights, for the Overview. */
export function LiveActivitiesPanel() {
  const worldState = useWorldState();
  const now = useNow(30_000);
  const view = worldState.data;

  return (
    <Card className="sci-fi-panel gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-cyan/10 text-cyan">
          <Radar className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>
        {view?.available && <StatusBadge status={view.stale ? "warning" : "success"} label={view.stale ? "Behind" : "Live"} />}
      </div>

      <div className="space-y-1.5">
        <h3 className="section-label">Live activities</h3>
        {worldState.isPending ? (
          <div className="space-y-2" role="status" aria-label="Loading live activities">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : worldState.isError ? (
          <p className="text-sm text-destructive">Couldn&apos;t load the world state: {worldState.error.message}</p>
        ) : !worldState.data.available ? (
          <p className="text-sm text-muted-foreground">{worldState.data.lastError ?? "The world state has not loaded yet."}</p>
        ) : (
          <WorldHighlights highlights={worldState.data.highlights} now={now} limit={4} />
        )}
      </div>

      <Button asChild variant="outline" size="sm" className="w-fit">
        <Link to="/world-state">
          All activities
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </Card>
  );
}
