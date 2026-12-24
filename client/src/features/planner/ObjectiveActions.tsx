import type { PlannedObjective } from "@origin-companion/shared";
import { Check, EyeOff, RotateCcw } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSetObjectiveStatus } from "./use-planner";

interface ObjectiveActionsProps {
  objective: PlannedObjective;
  className?: string;
}

/** Manual corrections: mark complete, dismiss, or undo your own mark. Evidence-based completion has no undo. */
export function ObjectiveActions({ objective, className }: ObjectiveActionsProps) {
  const { setStatus, isPending, isError, error } = useSetObjectiveStatus();
  const { id, title, manual, status } = objective;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap gap-2">
        {manual === "complete" && (
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => setStatus(id, null)} aria-label={`Undo complete for ${title}`}>
            <RotateCcw aria-hidden="true" />
            Undo complete
          </Button>
        )}
        {manual === "dismissed" && (
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => setStatus(id, null)} aria-label={`Restore ${title}`}>
            <RotateCcw aria-hidden="true" />
            Restore
          </Button>
        )}
        {manual === null && status !== "completed" && (
          <>
            <Button size="sm" disabled={isPending} onClick={() => setStatus(id, "complete")} aria-label={`Mark ${title} complete`}>
              <Check aria-hidden="true" />
              Mark complete
            </Button>
            <Button variant="ghost" size="sm" disabled={isPending} onClick={() => setStatus(id, "dismissed")} aria-label={`Dismiss ${title}`}>
              <EyeOff aria-hidden="true" />
              Dismiss
            </Button>
          </>
        )}
      </div>
      {isError && <InlineAlert tone="error">{error.message}</InlineAlert>}
    </div>
  );
}
