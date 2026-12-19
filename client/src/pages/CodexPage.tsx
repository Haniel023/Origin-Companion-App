import { useId, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, BookOpen, Search } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { categoryLabel, codexItemPath } from "@/features/codex/codex-labels";
import { CodexItemView } from "@/features/codex/CodexItemView";
import { GameDataPanel } from "@/features/codex/GameDataPanel";
import { useCodexItem, useCodexSearch, useGameDataStatus } from "@/features/codex/use-codex";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getNavItem } from "@/layouts/navigation";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/utils/format";

const PAGE_SIZE = 24;

export default function CodexPage() {
  const item = getNavItem("codex");
  const status = useGameDataStatus();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Knowledge & Tools" title="Codex" description={item.description} />

      {status.isPending ? (
        <LoadingState title="Checking game data" />
      ) : status.isError ? (
        <ErrorState
          title="Couldn't check game data"
          description={status.error.message}
          onRetry={() => void status.refetch()}
        />
      ) : !status.data.available ? (
        <Card className="sci-fi-panel">
          <CardContent className="space-y-4">
            <EmptyState
              icon={BookOpen}
              title={status.data.refreshing ? "Downloading game data…" : "No game data yet"}
              description="The Codex searches a local copy of community-maintained item data: Warframes, weapons, mods, Arcanes, resources, relics, quests and Star Chart nodes, with drop locations."
            />
            <div className="mx-auto max-w-xl">
              <GameDataPanel status={status.data} />
            </div>
          </CardContent>
        </Card>
      ) : (
        <CodexBrowser categories={status.data.categories} footer={<GameDataPanel status={status.data} />} />
      )}
    </div>
  );
}

interface CodexBrowserProps {
  categories: Array<{ category: string; count: number }>;
  footer: ReactNode;
}

function CodexBrowser({ categories, footer }: CodexBrowserProps) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const category = params.get("category");
  const page = Math.max(0, Number(params.get("page") ?? "0") || 0);
  const selected = params.get("item");

  const debouncedQuery = useDebouncedValue(query, 250);
  const search = useCodexSearch(
    { query: debouncedQuery, category, limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    true
  );
  const detail = useCodexItem(selected);

  const searchId = useId();
  const categoryId = useId();

  function update(changes: Record<string, string | null>, replace = true) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace });
  }

  const total = search.data?.total ?? 0;
  const searching = search.isPending || search.isPlaceholderData || query !== debouncedQuery;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <section aria-label="Search the Codex" className={cn("space-y-3", selected && "hidden lg:block")}>
        <div className="space-y-2">
          <label htmlFor={searchId} className="sr-only">
            Search items
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => update({ q: event.target.value, page: null })}
              placeholder="Search items, mods, relics…"
              autoComplete="off"
              className="pl-9"
            />
          </div>

          <label htmlFor={categoryId} className="sr-only">
            Category
          </label>
          <select
            id={categoryId}
            value={category ?? ""}
            onChange={(event) => update({ category: event.target.value, page: null })}
            className="h-9 w-full rounded-md border border-input bg-input/30 px-3 text-sm [color-scheme:dark] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <option value="">All categories</option>
            {categories.map((entry) => (
              <option key={entry.category} value={entry.category}>
                {categoryLabel(entry.category)} ({formatNumber(entry.count)})
              </option>
            ))}
          </select>
        </div>

        <p aria-live="polite" className="text-xs text-muted-foreground">
          {search.isError ? search.error.message : searching ? "Searching…" : `${formatNumber(total)} results`}
        </p>

        {search.data && search.data.items.length > 0 && (
          <ul
            className={cn("divide-y divide-border overflow-hidden rounded-lg border border-border transition-opacity", searching && "opacity-60")}
            aria-label="Results"
            aria-busy={searching}
          >
            {search.data.items.map((result) => (
              <li key={result.uniqueName}>
                <Link
                  to={codexItemPath(result.uniqueName) + (query ? `&q=${encodeURIComponent(query)}` : "") + (category ? `&category=${encodeURIComponent(category)}` : "")}
                  aria-current={selected === result.uniqueName ? "true" : undefined}
                  className={cn(
                    "flex items-center justify-between gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-surface-hover",
                    selected === result.uniqueName && "bg-accent"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{result.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {categoryLabel(result.category)}
                      {result.detail ? ` · ${result.detail}` : result.type && result.type !== result.category ? ` · ${result.type}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {result.isPrime && <StatusBadge status="warning" label="Prime" />}
                    {result.vaulted === true && <StatusBadge status="neutral" label="Vaulted" />}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {search.data && !searching && search.data.items.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            Nothing matches “{debouncedQuery}”. Try a shorter name.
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

        <Card className="sci-fi-panel">
          <CardContent>{footer}</CardContent>
        </Card>
      </section>

      <section aria-label="Item details" className={cn("min-w-0", !selected && "hidden lg:block")}>
        <Card className="sci-fi-panel lg:sticky lg:top-24">
          <CardContent className="space-y-4">
            {selected && (
              <Button variant="ghost" size="sm" className="-ml-2 lg:hidden" onClick={() => update({ item: null }, false)}>
                <ArrowLeft aria-hidden="true" />
                Back to results
              </Button>
            )}
            {!selected ? (
              <EmptyState icon={BookOpen} title="Pick an item" description="Choose a result to see its stats, drop locations, components and sources." />
            ) : detail.isPending ? (
              <LoadingState title="Loading item" />
            ) : detail.isError ? (
              <ErrorState title="Couldn't load this item" description={detail.error.message} onRetry={() => void detail.refetch()} />
            ) : (
              <CodexItemView item={detail.data} />
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
