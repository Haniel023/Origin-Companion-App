import { useId, useState, type FormEvent } from "react";
import type { MarketVariant, MarketWatchEntry } from "@origin-companion/shared";
import { Eye, EyeOff, Loader2 } from "lucide-react";

import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPlatinum, variantLabel } from "./market-format";
import { useRemoveWatch, useSaveWatch } from "./use-market";

interface WatchControlProps {
  slug: string;
  name: string;
  variant: MarketVariant;
  watch: MarketWatchEntry | null;
}

/** Adds the item to the local watchlist with an optional target price. */
export function WatchControl({ slug, name, variant, watch }: WatchControlProps) {
  const save = useSaveWatch();
  const remove = useRemoveWatch();
  const targetId = useId();
  const [target, setTarget] = useState(watch?.targetPrice ? String(watch.targetPrice) : "");
  const targetNumber = target.trim() === "" ? null : Number(target);
  const validTarget = targetNumber === null || (Number.isInteger(targetNumber) && targetNumber >= 1 && targetNumber <= 100_000);
  const busy = save.isPending || remove.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validTarget) return;
    save.mutate({ slug, rank: variant.rank, subtype: variant.subtype, targetPrice: targetNumber });
  }

  const error = save.error ?? remove.error;

  return (
    <form onSubmit={submit} className="space-y-2 text-sm">
      {watch && (
        <p className="text-muted-foreground">
          On your watchlist
          {watch.rank !== null || watch.subtype !== null ? ` (${variantLabel(watch)})` : ""}
          {watch.targetPrice !== null ? ` · target ${formatPlatinum(watch.targetPrice)}` : ""}.
        </p>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <label htmlFor={targetId} className="text-xs text-muted-foreground">
            Target price (optional)
          </label>
          <Input
            id={targetId}
            type="number"
            inputMode="numeric"
            min={1}
            max={100000}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            aria-invalid={!validTarget}
            className="w-32"
          />
        </div>
        <Button type="submit" variant={watch ? "outline" : "default"} disabled={busy || !validTarget}>
          {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {watch ? "Update watch" : `Watch ${name}`}
        </Button>
        {watch && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => remove.mutate(slug)}>
            <EyeOff aria-hidden="true" />
            Stop watching
          </Button>
        )}
      </div>
      {!validTarget && (
        <p role="alert" className="text-xs text-destructive">
          Enter a whole number of Platinum between 1 and 100,000.
        </p>
      )}
      {error && <InlineAlert tone="error">{error.message}</InlineAlert>}
    </form>
  );
}
