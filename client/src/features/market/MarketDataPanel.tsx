import { useId } from "react";
import type { MarketPlatform, MarketStatus } from "@origin-companion/shared";
import { Download, Loader2, RefreshCw, Store } from "lucide-react";

import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatNumber, formatRelativeTime } from "@/utils/format";
import { PLATFORM_LABEL, PLATFORMS } from "./market-format";
import { useRefreshMarketItems, useUpdateMarketPreferences } from "./use-market";

/** Item list freshness, the download action and the platform used for prices. */
export function MarketDataPanel({ status }: { status: MarketStatus }) {
  const refresh = useRefreshMarketItems();
  const now = useNow(30_000);
  const waiting =
    status.nextRefreshAllowedAt && Date.parse(status.nextRefreshAllowedAt) > now ? status.nextRefreshAllowedAt : null;
  const busy = status.refreshing || refresh.isPending;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {busy ? (
          <StatusBadge status="info" label="Downloading" pulse />
        ) : status.itemsAvailable ? (
          <StatusBadge status={status.itemsStale ? "warning" : "success"} label={status.itemsStale ? "Over a week old" : "Item list ready"} />
        ) : (
          <StatusBadge status="neutral" label="Not downloaded" />
        )}
        {status.itemsAvailable && <span className="text-muted-foreground">{formatNumber(status.itemCount)} tradable items</span>}
      </div>

      {status.itemsFetchedAt && (
        <p className="text-muted-foreground">
          Item list downloaded{" "}
          <time dateTime={status.itemsFetchedAt} title={formatDateTime(status.itemsFetchedAt)}>
            {formatRelativeTime(status.itemsFetchedAt, now)}
          </time>
        </p>
      )}

      {status.backoffUntil && Date.parse(status.backoffUntil) > now && (
        <InlineAlert tone="warning" title="warframe.market asked to slow down">
          No requests are sent until {formatRelativeTime(status.backoffUntil, now)}. Stored data stays available.
        </InlineAlert>
      )}
      {status.lastError && !busy && (
        <InlineAlert tone="warning" title="Last download failed">
          {status.lastError}
        </InlineAlert>
      )}
      {refresh.isError && <InlineAlert tone="error">{refresh.error.message}</InlineAlert>}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant={status.itemsAvailable ? "outline" : "default"} onClick={() => refresh.mutate()} disabled={busy || waiting !== null}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : status.itemsAvailable ? <RefreshCw aria-hidden="true" /> : <Download aria-hidden="true" />}
          {busy ? "Downloading…" : status.itemsAvailable ? "Update item list" : "Download item list"}
        </Button>
        {waiting && <span className="text-xs text-muted-foreground">Next update available {formatRelativeTime(waiting, now)}</span>}
      </div>

      <MarketPreferencesForm status={status} />

      <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground">
        <Store className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{status.attribution}</span>
      </p>
    </div>
  );
}

function MarketPreferencesForm({ status }: { status: MarketStatus }) {
  const update = useUpdateMarketPreferences();
  const platformId = useId();
  const crossplayId = useId();
  const { platform, crossplay } = status.preferences;

  return (
    <fieldset className="space-y-2 rounded-lg border border-border p-3" disabled={update.isPending}>
      <legend className="section-label px-1">Prices for</legend>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={platformId} className="sr-only">
          Platform
        </label>
        <NativeSelect
          id={platformId}
          value={platform}
          onChange={(event) => update.mutate({ platform: event.target.value as MarketPlatform })}
        >
          {PLATFORMS.map((value) => (
            <option key={value} value={value}>
              {PLATFORM_LABEL[value]}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor={crossplayId} className="flex items-center gap-2 text-sm">
          <input
            id={crossplayId}
            type="checkbox"
            checked={crossplay}
            onChange={(event) => update.mutate({ crossplay: event.target.checked })}
            className="size-4 accent-primary"
          />
          Include cross-play traders
        </label>
      </div>
      {update.isError && <InlineAlert tone="error">{update.error.message}</InlineAlert>}
    </fieldset>
  );
}
