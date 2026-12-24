import { useId, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, Search, Store } from "lucide-react";
import type { MarketVariant } from "@origin-companion/shared";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { capitalize, parseVariant } from "@/features/market/market-format";
import { marketItemPath } from "@/features/market/market-paths";
import { MarketDataPanel } from "@/features/market/MarketDataPanel";
import { MarketItemDetail } from "@/features/market/MarketItemDetail";
import { useMarketItem, useMarketSearch, useMarketStatus } from "@/features/market/use-market";
import { Watchlist } from "@/features/market/Watchlist";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getNavItem } from "@/layouts/navigation";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/utils/format";

const PAGE_SIZE = 20;

export default function MarketPage() {
  const nav = getNavItem("market");
  const status = useMarketStatus();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Knowledge & Tools" title="Market" description={nav.description} />

      {status.isPending ? (
        <LoadingState title="Checking market data" />
      ) : status.isError ? (
        <ErrorState title="Couldn't check market data" description={status.error.message} onRetry={() => void status.refetch()} />
      ) : !status.data.itemsAvailable ? (
        <Card className="sci-fi-panel">
          <CardContent className="space-y-4">
            <EmptyState
              icon={Store}
              title="No market item list yet"
              description="Download warframe.market's list of tradable items once. Searching uses this local copy; prices are looked up only when you open an item."
            />
            <div className="mx-auto max-w-xl">
              <MarketDataPanel status={status.data} />
            </div>
          </CardContent>
        </Card>
      ) : (
        <MarketBrowser
          sidebar={
            <>
              <Card className="sci-fi-panel">
                <CardHeader>
                  <CardTitle className="font-display text-lg tracking-wide">Watchlist</CardTitle>
                </CardHeader>
                <CardContent>
                  <Watchlist />
                </CardContent>
              </Card>
              <Card className="sci-fi-panel">
                <CardContent>
                  <MarketDataPanel status={status.data} />
                </CardContent>
              </Card>
            </>
          }
        />
      )}
    </div>
  );
}

function MarketBrowser({ sidebar }: { sidebar: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const page = Math.max(0, Number(params.get("page") ?? "0") || 0);
  const selected = params.get("item");
  const variant = parseVariant(params.get("rank"), params.get("subtype"));

  const debouncedQuery = useDebouncedValue(query, 300);
  const search = useMarketSearch({ query: debouncedQuery, limit: PAGE_SIZE, offset: page * PAGE_SIZE });
  const detail = useMarketItem(selected, variant);
  const searchId = useId();

  function update(changes: Record<string, string | null>, replace = true) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace });
  }

  function selectVariant(next: MarketVariant) {
    update({ rank: next.rank === null ? null : String(next.rank), subtype: next.subtype });
  }

  const total = search.data?.total ?? 0;
  const searching = search.isPending || search.isPlaceholderData || query !== debouncedQuery;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const linkSuffix = query ? `&q=${encodeURIComponent(query)}` : "";

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className={cn("space-y-4", selected && "hidden lg:block")}>
        <section aria-label="Search the market" className="space-y-3">
          <label htmlFor={searchId} className="sr-only">
            Search tradable items
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => update({ q: event.target.value, page: null })}
              placeholder="Search prime parts, mods, Arcanes…"
              autoComplete="off"
              className="pl-9"
            />
          </div>

          <p aria-live="polite" className="text-xs text-muted-foreground">
            {search.isError ? search.error.message : searching ? "Searching…" : `${formatNumber(total)} items`}
          </p>

          {search.data && search.data.items.length > 0 && (
            <ul
              className={cn("divide-y divide-border overflow-hidden rounded-lg border border-border transition-opacity", searching && "opacity-60")}
              aria-label="Market results"
              aria-busy={searching}
            >
              {search.data.items.map((result) => (
                <li key={result.slug}>
                  <Link
                    to={marketItemPath(result.slug) + linkSuffix}
                    aria-current={selected === result.slug ? "true" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-surface-hover",
                      selected === result.slug && "bg-accent"
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{result.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.tags.slice(0, 3).map(capitalize).join(" · ")}
                      </span>
                    </span>
                    {result.vaulted === true && <StatusBadge status="neutral" label="Vaulted" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {search.data && !searching && search.data.items.length === 0 && (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              Nothing matches “{debouncedQuery}”. Try part of the name.
            </p>
          )}

          {pages > 1 && (
            <nav aria-label="Result pages" className="flex items-center justify-between gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => update({ page: String(page - 1) })}>
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {page + 1} of {pages}
              </span>
              <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => update({ page: String(page + 1) })}>
                Next
              </Button>
            </nav>
          )}
        </section>
        {sidebar}
      </div>

      <section aria-label="Item prices" className={cn("min-w-0", !selected && "hidden lg:block")}>
        <Card className="sci-fi-panel">
          <CardContent className="space-y-4">
            {selected && (
              <Button variant="ghost" size="sm" className="-ml-2 lg:hidden" onClick={() => update({ item: null, rank: null, subtype: null }, false)}>
                <ArrowLeft aria-hidden="true" />
                Back to search
              </Button>
            )}
            {!selected ? (
              <EmptyState
                icon={Store}
                title="Pick an item"
                description="Choose an item to see who is selling and buying it right now, reported sales, farming estimates and set prices."
              />
            ) : detail.isPending ? (
              <LoadingState title="Looking up prices" description="Asking warframe.market for current listings." />
            ) : detail.isError ? (
              <ErrorState title="Couldn't load prices" description={detail.error.message} onRetry={() => void detail.refetch()} />
            ) : (
              <MarketItemDetail view={detail.data} onVariantChange={selectVariant} />
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
