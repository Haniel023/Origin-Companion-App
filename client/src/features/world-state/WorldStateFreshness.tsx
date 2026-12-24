import type { WorldStateView } from "@origin-companion/shared";
import { Loader2, RefreshCw } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatRelativeTime } from "@/utils/format";
import { useRefreshWorldState } from "./use-world-state";

/** Where the data comes from, how old it is, and a manual refresh limited to once a minute. */
export function WorldStateFreshness({ view, now }: { view: WorldStateView; now: number }) {
  const refresh = useRefreshWorldState();
  const waiting = view.nextRefreshAllowedAt && Date.parse(view.nextRefreshAllowedAt) > now;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <StatusBadge status={view.stale ? "warning" : "success"} label={view.stale ? "Behind" : "Current"} />
        <span className="text-muted-foreground">
          {view.sourceTimestamp && (
            <>
              Source data from{" "}
              <time dateTime={view.sourceTimestamp} title={formatDateTime(view.sourceTimestamp)}>
                {formatRelativeTime(view.sourceTimestamp, now)}
              </time>
            </>
          )}
          {view.sourceTimestamp && view.fetchedAt && " · "}
          {view.fetchedAt && (
            <>
              checked{" "}
              <time dateTime={view.fetchedAt} title={formatDateTime(view.fetchedAt)}>
                {formatRelativeTime(view.fetchedAt, now)}
              </time>
            </>
          )}
        </span>
      </div>
      <Button variant="outline" size="sm" onClick={() => refresh.mutate()} disabled={refresh.isPending || Boolean(waiting)}>
        {refresh.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
        Check now
      </Button>

      {view.stale && (
        <InlineAlert tone="warning" title="The world state may be out of date">
          {view.lastError
            ? `${view.lastError} Showing the last copy that loaded.`
            : "The source has not updated recently. Ended activities are hidden and cycles marked “estimated” are worked out from their usual lengths."}
        </InlineAlert>
      )}
      {refresh.isError && <InlineAlert tone="error">{refresh.error.message}</InlineAlert>}

      <p className="text-xs leading-relaxed text-muted-foreground">
        PC world state. {view.attribution}{" "}
        <a href={view.sourceUrl} target="_blank" rel="noreferrer" className="text-info hover:underline">
          About the source
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </div>
  );
}
