import { Link } from "react-router";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatRelativeTime } from "@/utils/format";
import { formatPlatinum, variantLabel } from "./market-format";
import { marketItemPath } from "./market-paths";
import { useRefreshWatchlist, useRemoveWatch, useWatchlist } from "./use-market";

/** Locally stored watchlist. Prices update only when refreshed or opened: there are no background alerts. */
export function Watchlist() {
  const watchlist = useWatchlist();
  const refresh = useRefreshWatchlist();
  const remove = useRemoveWatch();
  const now = useNow(30_000);

  if (watchlist.isPending) return <LoadingState title="Loading watchlist" />;
  if (watchlist.isError) {
    return <ErrorState title="Couldn't load the watchlist" description={watchlist.error.message} onRetry={() => void watchlist.refetch()} />;
  }

  const entries = watchlist.data;
  const result = refresh.data;

  return (
    <div className="space-y-3 text-sm">
      {entries.length === 0 ? (
        <p className="text-muted-foreground">Nothing watched yet. Open an item and choose Watch to follow its price here.</p>
      ) : (
        <ul className="divide-y divide-border" aria-label="Watched items">
          {entries.map((entry) => (
            <li key={entry.slug} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0 space-y-0.5">
                <Link to={marketItemPath(entry.slug, entry)} className="block truncate font-medium hover:text-primary">
                  {entry.item?.name ?? entry.slug}
                  {(entry.rank !== null || entry.subtype !== null) && (
                    <span className="font-normal text-muted-foreground"> · {variantLabel(entry)}</span>
                  )}
                </Link>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {entry.latest ? (
                    <>
                      Ask {formatPlatinum(entry.latest.medianSell)} · bid {formatPlatinum(entry.latest.highestBuy)} ·{" "}
                      {formatRelativeTime(entry.latest.capturedAt, now)}
                    </>
                  ) : (
                    "No price yet: refresh or open it."
                  )}
                  {entry.targetPrice !== null && <> · target {formatPlatinum(entry.targetPrice)}</>}
                </p>
                {entry.atTarget && <StatusBadge status="success" label="At or below target" />}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Stop watching ${entry.item?.name ?? entry.slug}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(entry.slug)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {entries.length > 0 && (
        <Button variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
          {refresh.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
          {refresh.isPending ? "Refreshing…" : "Refresh prices"}
        </Button>
      )}
      {result && (
        <p role="status" className="text-xs text-muted-foreground">
          Updated {result.refreshed}
          {result.failed > 0 && `, ${result.failed} failed`}
          {result.skipped > 0 && `, ${result.skipped} skipped because warframe.market asked to slow down`}.
        </p>
      )}
      {refresh.isError && <InlineAlert tone="error">{refresh.error.message}</InlineAlert>}
      {remove.isError && <InlineAlert tone="error">{remove.error.message}</InlineAlert>}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Stored on this computer. Prices change only when you refresh or open an item; there are no background alerts.
      </p>
    </div>
  );
}
