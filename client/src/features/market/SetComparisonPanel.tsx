import { useState } from "react";
import { Layers, Loader2 } from "lucide-react";

import { ErrorState } from "@/components/feedback/ErrorState";
import { Button } from "@/components/ui/button";
import { formatPlatinum } from "./market-format";
import { useSetComparison } from "./use-market";

/** Set price against the sum of its parts. Loaded on request: it looks up every part. */
export function SetComparisonPanel({ slug }: { slug: string }) {
  const [requested, setRequested] = useState(false);
  const comparison = useSetComparison(slug, requested);

  if (!requested) {
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">Looks up each part&apos;s asking price. This sends one request per part, so it takes a few seconds.</p>
        <Button variant="outline" onClick={() => setRequested(true)}>
          <Layers aria-hidden="true" />
          Compare set with parts
        </Button>
      </div>
    );
  }

  if (comparison.isPending) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Looking up the parts…
      </p>
    );
  }

  if (comparison.isError) {
    return <ErrorState title="Couldn't compare the set" description={comparison.error.message} onRetry={() => void comparison.refetch()} />;
  }

  const { set, parts, partsTotal } = comparison.data;
  const difference = partsTotal !== null && set.medianOfBest !== null ? partsTotal - set.medianOfBest : null;

  return (
    <div className="space-y-3 text-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">Typical asking price of the set and each part</caption>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-3 font-medium">Item</th>
              <th scope="col" className="py-1 pr-3 font-medium">Typical ask</th>
              <th scope="col" className="py-1 font-medium">Prices used</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {parts.map((part) => (
              <tr key={part.slug} className="border-t border-border">
                <td className="py-1 pr-3">
                  {part.name}
                  {part.quantity > 1 && <span className="text-muted-foreground"> × {part.quantity}</span>}
                </td>
                <td className="py-1 pr-3">{formatPlatinum(part.medianOfBest)}</td>
                <td className="py-1 text-muted-foreground">{part.sampleSize}</td>
              </tr>
            ))}
            <tr className="border-t border-border font-medium">
              <td className="py-1 pr-3">Parts total</td>
              <td className="py-1 pr-3">{formatPlatinum(partsTotal)}</td>
              <td />
            </tr>
            <tr className="border-t border-border font-medium">
              <td className="py-1 pr-3">{set.name}</td>
              <td className="py-1 pr-3 text-primary">{formatPlatinum(set.medianOfBest)}</td>
              <td className="py-1 text-muted-foreground">{set.sampleSize}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {difference === null
          ? "Some prices are missing because nobody is selling in game right now."
          : difference > 0
            ? `Buying the full set is about ${formatPlatinum(difference)} cheaper than buying the parts separately.`
            : difference < 0
              ? `Buying the parts separately is about ${formatPlatinum(-difference)} cheaper than the set.`
              : "The set and its parts cost about the same."}{" "}
        Uses the median of the five best in-game asks for each item; listings, not completed trades.
      </p>
    </div>
  );
}
