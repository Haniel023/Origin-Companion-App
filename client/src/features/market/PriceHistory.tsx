import type { MarketHistory } from "@origin-companion/shared";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatNumber } from "@/utils/format";
import { formatPlatinum } from "./market-format";

const DAYS_SHOWN = 10;
const SNAPSHOTS_SHOWN = 8;
const WEEK_MS = 7 * 24 * 60 * 60_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** Reported closed orders and the app's own listing snapshots, kept visibly apart. */
export function PriceHistory({ history }: { history: MarketHistory }) {
  const now = useNow(60 * 60_000);
  // Calendar days, not the last seven entries: days without reported sales have no entry.
  const lastWeek = history.closed.filter((day) => Date.parse(`${day.date}T00:00:00Z`) >= now - WEEK_MS);
  const weekVolume = lastWeek.reduce((sum, day) => sum + day.volume, 0);
  const weekMedian = median(lastWeek.map((day) => day.median));
  const days = history.closed.slice(-DAYS_SHOWN).reverse();
  const snapshots = history.snapshots.slice(-SNAPSHOTS_SHOWN).reverse();

  return (
    <div className="space-y-5">
      <section aria-labelledby="closed-orders-heading" className="space-y-2">
        <h4 id="closed-orders-heading" className="text-sm font-medium">
          Reported closed orders
        </h4>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Daily figures from orders that sellers marked as sold on warframe.market. Reported by players, not verified trades.
        </p>
        {history.closedError ? (
          <InlineAlert tone="warning" title="History unavailable">
            {history.closedError}
          </InlineAlert>
        ) : history.closed.length === 0 ? (
          <p className="text-sm text-muted-foreground">No closed orders reported for this variant in the last 90 days.</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Median, last 7 days</dt>
                <dd className="stat-value text-xl">{formatPlatinum(weekMedian)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Reported sales, last 7 days</dt>
                <dd className="stat-value text-xl">{formatNumber(weekVolume)}</dd>
              </div>
            </dl>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Reported closed orders by day, newest first</caption>
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1 pr-3 font-medium">Day</th>
                    <th scope="col" className="py-1 pr-3 font-medium">Sales</th>
                    <th scope="col" className="py-1 pr-3 font-medium">Median</th>
                    <th scope="col" className="py-1 font-medium">Range</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {days.map((day) => (
                    <tr key={day.date} className="border-t border-border">
                      <td className="py-1 pr-3">{day.date}</td>
                      <td className="py-1 pr-3">{formatNumber(day.volume)}</td>
                      <td className="py-1 pr-3">{formatPlatinum(day.median)}</td>
                      <td className="py-1 text-muted-foreground">
                        {formatPlatinum(day.min)} – {formatPlatinum(day.max)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="snapshots-heading" className="space-y-2">
        <h4 id="snapshots-heading" className="text-sm font-medium">
          Your listing snapshots
        </h4>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Recorded by this app when you look at an item or refresh the watchlist (at most every 15 minutes, kept 90 days).
          These are listings, not trades.
        </p>
        {snapshots.length === 0 ? (
          <p className="text-sm text-muted-foreground">No snapshots yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Listing snapshots, newest first</caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-3 font-medium">When</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Lowest ask</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Median ask</th>
                  <th scope="col" className="py-1 font-medium">Highest bid</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {snapshots.map((snapshot) => (
                  <tr key={snapshot.capturedAt} className="border-t border-border">
                    <td className="py-1 pr-3 whitespace-nowrap">{formatDateTime(snapshot.capturedAt)}</td>
                    <td className="py-1 pr-3">{formatPlatinum(snapshot.lowestSell)}</td>
                    <td className="py-1 pr-3">{formatPlatinum(snapshot.medianSell)}</td>
                    <td className="py-1">{formatPlatinum(snapshot.highestBuy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
