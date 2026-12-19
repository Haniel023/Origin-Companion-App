import { useId, useMemo, useState } from "react";
import type { ManualItemStatus, MasteryItem, MasteryStatus } from "@origin-companion/shared";
import { Search } from "lucide-react";
import { Link } from "react-router";

import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusBadge } from "@/components/common/StatusBadge";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categoryLabel, codexItemPath } from "@/features/codex/codex-labels";
import { formatNumber, formatXp } from "@/utils/format";
import { EVIDENCE_LABEL, MASTERY_STATUS } from "./progression-labels";
import { useSetManualProgress } from "./use-progression";

const PAGE = 60;

interface Filters {
  query: string;
  category: string;
  status: MasteryStatus | "";
}

function matches(item: MasteryItem, { query, category, status }: Filters): boolean {
  const needle = query.trim().toLowerCase();
  return (
    (!needle || item.name.toLowerCase().includes(needle)) &&
    (!category || item.category === category) &&
    (!status || item.status === status)
  );
}

function rankText(item: MasteryItem): string {
  if (item.manual === "mastered") return `Rank ${item.maxRank} of ${item.maxRank}`;
  if (item.rank === null) return "No XP recorded";
  const beyond = item.maxRank > item.rankVerifiedUpTo && item.rank >= item.rankVerifiedUpTo;
  return `Rank ${item.rank}${beyond ? "+" : ""} of ${item.maxRank}`;
}

/** Filterable list of masterable items with manual corrections. */
export function MasteryChecklist({ items, categories }: { items: MasteryItem[]; categories: string[] }) {
  const [filters, setFilters] = useState<Filters>({ query: "", category: "", status: "" });
  const [shown, setShown] = useState(PAGE);
  const setManual = useSetManualProgress();
  const ids = { search: useId(), category: useId(), status: useId() };

  const filtered = useMemo(() => items.filter((item) => matches(item, filters)), [items, filters]);
  const update = (changes: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setShown(PAGE);
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative">
          <label htmlFor={ids.search} className="sr-only">
            Filter by name
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id={ids.search}
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder="Filter by name…"
            autoComplete="off"
            className="pl-9"
          />
        </div>
        <label htmlFor={ids.category} className="sr-only">
          Category
        </label>
        <NativeSelect id={ids.category} value={filters.category} onChange={(event) => update({ category: event.target.value })}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor={ids.status} className="sr-only">
          Status
        </label>
        <NativeSelect
          id={ids.status}
          value={filters.status}
          onChange={(event) => update({ status: event.target.value as Filters["status"] })}
        >
          <option value="">Any status</option>
          {(Object.keys(MASTERY_STATUS) as MasteryStatus[]).map((status) => (
            <option key={status} value={status}>
              {MASTERY_STATUS[status].label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <p aria-live="polite" className="text-xs text-muted-foreground">
        {formatNumber(filtered.length)} of {formatNumber(items.length)} items
      </p>
      {setManual.isError && <InlineAlert tone="error">{setManual.error.message}</InlineAlert>}

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border" aria-label="Masterable items">
        {filtered.slice(0, shown).map((item) => (
          <li key={item.uniqueName} className="flex flex-col gap-2 px-3 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <Link to={codexItemPath(item.uniqueName)} className="block truncate font-medium hover:text-cyan hover:underline">
                {item.name}
              </Link>
              <p className="truncate text-xs text-muted-foreground">
                {categoryLabel(item.category)}
                {item.detail ? ` · ${item.detail}` : ""} · {rankText(item)}
                {item.xp !== null ? ` · ${formatXp(item.xp)} XP` : ""}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <StatusBadge status={MASTERY_STATUS[item.status].badge} label={MASTERY_STATUS[item.status].label} />
              <label className="sr-only" htmlFor={`manual-${item.uniqueName}`}>
                Correction for {item.name}
              </label>
              <NativeSelect
                id={`manual-${item.uniqueName}`}
                value={item.manual ?? ""}
                disabled={setManual.isPending}
                onChange={(event) =>
                  setManual.mutate({
                    kind: "item",
                    key: item.uniqueName,
                    status: (event.target.value || null) as ManualItemStatus | null,
                  })
                }
                className="h-8 text-xs"
                title={EVIDENCE_LABEL[item.evidence]}
              >
                <option value="">{item.evidence === "unknown" || item.evidence === "manual" ? "Use profile evidence" : "From profile"}</option>
                <option value="mastered">Mark mastered</option>
                <option value="not-mastered">Mark not mastered</option>
              </NativeSelect>
            </div>
          </li>
        ))}
      </ul>

      {filtered.length === 0 && (
        <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No items match these filters.</p>
      )}
      {filtered.length > shown && (
        <Button variant="outline" className="w-full" onClick={() => setShown((count) => count + PAGE)}>
          Show {Math.min(PAGE, filtered.length - shown)} more
        </Button>
      )}
    </div>
  );
}
