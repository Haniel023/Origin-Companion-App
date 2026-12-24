import { useId, useState } from "react";
import type { CodexItemSummary } from "@origin-companion/shared";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { categoryLabel } from "@/features/codex/codex-labels";
import { useCodexSearch } from "@/features/codex/use-codex";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

interface ItemPickerProps {
  label: string;
  placeholder: string;
  actionLabel: string;
  onPick: (item: CodexItemSummary) => void;
  disabled?: boolean;
}

/** Searches the local game data and offers each result as a button. */
export function ItemPicker({ label, placeholder, actionLabel, onPick, disabled = false }: ItemPickerProps) {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query.trim(), 250);
  const search = useCodexSearch({ query: debounced, category: null, limit: 8, offset: 0 }, debounced.length >= 2);
  const inputId = useId();

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="text-xs text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="pl-9"
        />
      </div>
      {debounced.length >= 2 && search.data && (
        search.data.items.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nothing matches “{debounced}”.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border" aria-label={`${label}: results`}>
            {search.data.items.map((item) => (
              <li key={item.uniqueName} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{item.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {categoryLabel(item.category)}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onPick(item);
                    setQuery("");
                  }}
                  className="shrink-0 rounded-md border border-border px-2 py-1 text-xs hover:bg-surface-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50"
                  aria-label={`${actionLabel} ${item.name}${item.detail ? ` (${item.detail})` : ""}`}
                >
                  {actionLabel}
                </button>
              </li>
            ))}
          </ul>
        )
      )}
      {search.isError && <p className="text-xs text-destructive">{search.error.message}</p>}
    </div>
  );
}
