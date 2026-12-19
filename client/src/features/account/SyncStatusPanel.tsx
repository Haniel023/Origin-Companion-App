import type { ReactNode } from "react";
import type { AccountState } from "@origin-companion/shared";
import { Loader2, RefreshCw } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatRelativeTime } from "@/utils/format";
import { describeCooldown } from "./account-id";
import { sourceLabel, syncBadge, SYNC_ERROR_TEXT } from "./sync-status";
import { useSyncAccount } from "./use-account";

interface SyncStatusPanelProps {
  state: AccountState;
}

/** Freshness of the account data with a manual sync control that respects the cooldown. */
export function SyncStatusPanel({ state }: SyncStatusPanelProps) {
  const sync = useSyncAccount();
  const now = useNow(15_000);
  const { sync: status, preferences } = state;

  const badge = syncBadge(state);
  const waitingUntil =
    status.nextAllowedAt && Date.parse(status.nextAllowedAt) > now ? status.nextAllowedAt : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={badge.status} label={badge.label} />
        {status.latestSnapshot && (
          <StatusBadge status="neutral" label={sourceLabel(status.latestSnapshot.source)} />
        )}
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <SyncFact label="Last successful update">
          {status.lastSuccessAt ? (
            <time dateTime={status.lastSuccessAt} title={formatDateTime(status.lastSuccessAt)}>
              {formatRelativeTime(status.lastSuccessAt, now)}
            </time>
          ) : (
            "Never"
          )}
        </SyncFact>

        <SyncFact label="Next live sync">
          {!status.liveSyncAvailable ? (
            "Not available — import a newer file to update"
          ) : waitingUntil ? (
            <time dateTime={waitingUntil} title={formatDateTime(waitingUntil)}>
              {formatRelativeTime(waitingUntil, now)}
            </time>
          ) : (
            "Available now"
          )}
        </SyncFact>

        {status.liveSyncAvailable && (
          <SyncFact label="Cooldown">{describeCooldown(preferences.cooldownMinutes)}</SyncFact>
        )}

        {status.latestSnapshot && (
          <SyncFact label="Data confirmed">
            <time
              dateTime={status.latestSnapshot.lastConfirmedAt}
              title={formatDateTime(status.latestSnapshot.lastConfirmedAt)}
            >
              {formatRelativeTime(status.latestSnapshot.lastConfirmedAt, now)}
            </time>
          </SyncFact>
        )}
      </dl>

      {status.errorCode && (status.status === "failed" || status.status === "throttled") && (
        <InlineAlert tone="warning" title="Showing your last good data">
          {SYNC_ERROR_TEXT[status.errorCode]}
        </InlineAlert>
      )}

      {status.liveSyncAvailable && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => sync.mutate("manual")}
            disabled={sync.isPending || waitingUntil !== null}
          >
            {sync.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw aria-hidden="true" />
            )}
            {sync.isPending ? "Syncing…" : "Sync now"}
          </Button>

          <p aria-live="polite" className="text-xs text-muted-foreground">
            {sync.isError ? sync.error.message : sync.data?.message}
          </p>
        </div>
      )}
    </div>
  );
}

function SyncFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="section-label">{label}</dt>
      <dd className="text-foreground/90">{children}</dd>
    </div>
  );
}
