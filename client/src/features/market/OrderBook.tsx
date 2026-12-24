import type { MarketOrderBook, OrderSideSummary } from "@origin-companion/shared";

import { StatusBadge } from "@/components/common/StatusBadge";
import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatRelativeTime } from "@/utils/format";
import { formatPlatinum } from "./market-format";

interface SideProps {
  title: string;
  bestLabel: string;
  side: OrderSideSummary;
}

function OrderSide({ title, bestLabel, side }: SideProps) {
  return (
    <section aria-label={title} className="space-y-3 rounded-lg border border-border bg-background/40 p-3">
      <h4 className="section-label">{title}</h4>
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-muted-foreground">{bestLabel}</dt>
          <dd className="stat-value text-2xl text-primary">{formatPlatinum(side.best)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Median of best {side.sampleSize || 5}</dt>
          <dd className="stat-value text-2xl">{formatPlatinum(side.medianOfBest)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">
        {side.count === 0
          ? "Nobody online right now."
          : `${side.ingameCount} in game · ${side.count - side.ingameCount} online on the website. ${
              side.ingameCount > 0 ? "Prices above use players in game, who can trade now." : "Nobody in game: prices use website listings."
            }`}
      </p>
      {side.top.length > 0 && (
        <ul className="space-y-1 text-sm" aria-label={`${title}: top listings`}>
          {side.top.map((listing, index) => (
            <li key={index} className="flex items-center justify-between gap-2">
              <span className="tabular-nums">
                {formatPlatinum(listing.platinum)}
                {listing.quantity > 1 && <span className="text-muted-foreground"> × {listing.quantity}</span>}
              </span>
              <StatusBadge status={listing.status === "ingame" ? "success" : "neutral"} label={listing.status === "ingame" ? "In game" : "Online"} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function OrderBook({ orders }: { orders: MarketOrderBook }) {
  const now = useNow(30_000);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <OrderSide title="Sellers (asks)" bestLabel="Lowest ask" side={orders.sell} />
        <OrderSide title="Buyers (bids)" bestLabel="Highest bid" side={orders.buy} />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Asking and bidding prices from players listed right now, not completed trades. Offline players are left out
        ({orders.totalListings} listings in total, all variants).{" "}
        <time dateTime={orders.fetchedAt} title={formatDateTime(orders.fetchedAt)}>
          Checked {formatRelativeTime(orders.fetchedAt, now)}
        </time>
        {orders.cached && " (saved copy, refreshed every 5 minutes)"}.
      </p>
    </div>
  );
}
