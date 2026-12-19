import type { GameDataStatus } from "@origin-companion/shared";
import { DatabaseZap, Download, Loader2, RefreshCw } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatNumber, formatRelativeTime } from "@/utils/format";
import { useRefreshGameData } from "./use-codex";

/** Freshness of the local game data, with a download/update action. */
export function GameDataPanel({ status }: { status: GameDataStatus }) {
  const refresh = useRefreshGameData();
  const now = useNow(30_000);
  const waiting =
    status.nextRefreshAllowedAt && Date.parse(status.nextRefreshAllowedAt) > now ? status.nextRefreshAllowedAt : null;
  const busy = status.refreshing || refresh.isPending;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {status.refreshing ? (
          <StatusBadge status="info" label="Downloading" pulse />
        ) : status.available ? (
          <StatusBadge status={status.stale ? "warning" : "success"} label={status.stale ? "Over a week old" : "Up to date"} />
        ) : (
          <StatusBadge status="neutral" label="Not downloaded" />
        )}
        {status.available && (
          <span className="text-muted-foreground">{formatNumber(status.itemCount)} entries</span>
        )}
      </div>

      {status.fetchedAt && (
        <p className="text-muted-foreground">
          Downloaded{" "}
          <time dateTime={status.fetchedAt} title={formatDateTime(status.fetchedAt)}>
            {formatRelativeTime(status.fetchedAt, now)}
          </time>
          {status.sourceUpdatedAt && (
            <>
              {" "}· source updated{" "}
              <time dateTime={status.sourceUpdatedAt} title={formatDateTime(status.sourceUpdatedAt)}>
                {formatRelativeTime(status.sourceUpdatedAt, now)}
              </time>
            </>
          )}
        </p>
      )}

      {status.lastError && !status.refreshing && (
        <InlineAlert tone="warning" title="Last update failed">
          {status.lastError}
        </InlineAlert>
      )}
      {refresh.isError && <InlineAlert tone="error">{refresh.error.message}</InlineAlert>}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={status.available ? "outline" : "default"}
          onClick={() => refresh.mutate()}
          disabled={busy || waiting !== null}
        >
          {busy ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : status.available ? (
            <RefreshCw aria-hidden="true" />
          ) : (
            <Download aria-hidden="true" />
          )}
          {busy ? "Downloading…" : status.available ? "Update game data" : "Download game data"}
        </Button>
        {waiting && (
          <span className="text-xs text-muted-foreground">
            Next update available {formatRelativeTime(waiting, now)}
          </span>
        )}
      </div>

      <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
        <DatabaseZap className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>
          About 23 MB from GitHub, stored in the local database. {status.attribution}
        </span>
      </p>
    </div>
  );
}
