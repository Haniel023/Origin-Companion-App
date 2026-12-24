import { useId, type ReactNode } from "react";
import type { MarketItemView, MarketVariant } from "@origin-companion/shared";
import { ExternalLink } from "lucide-react";

import { NativeSelect } from "@/components/common/NativeSelect";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatNumber } from "@/utils/format";
import { FarmVsBuy } from "./FarmVsBuy";
import { capitalize, PLATFORM_LABEL, variantKey, variantLabel } from "./market-format";
import { OrderBook } from "./OrderBook";
import { PriceHistory } from "./PriceHistory";
import { SetComparisonPanel } from "./SetComparisonPanel";
import { WatchControl } from "./WatchControl";

interface MarketItemDetailProps {
  view: MarketItemView;
  onVariantChange: (variant: MarketVariant) => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="font-display text-lg font-semibold tracking-wide">{title}</h3>
      {children}
    </section>
  );
}

export function MarketItemDetail({ view, onVariantChange }: MarketItemDetailProps) {
  const { item, orders, preferences } = view;
  const variantId = useId();
  const isSet = item.tags.includes("set");
  const price = orders.sell.medianOfBest ?? orders.sell.best;

  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <h2 className="font-display text-2xl font-semibold tracking-wide">{item.name}</h2>
        <div className="flex flex-wrap gap-1.5">
          {item.tags.slice(0, 4).map((tag) => (
            <StatusBadge key={tag} status="neutral" label={capitalize(tag)} />
          ))}
          {item.vaulted === true && <StatusBadge status="warning" label="Vaulted" />}
          {item.ducats !== null && <StatusBadge status="info" label={`${formatNumber(item.ducats)} ducats`} />}
        </div>
        <p className="text-xs text-muted-foreground">
          {PLATFORM_LABEL[preferences.platform]}
          {preferences.crossplay ? " with cross-play traders" : " only"}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a href={view.marketUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-info hover:underline">
            Open on warframe.market
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          {view.wikiUrl && (
            <a href={view.wikiUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-info hover:underline">
              Wiki
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </div>
      </header>

      {view.variants.length > 1 && (
        <div className="space-y-1">
          <label htmlFor={variantId} className="block text-xs text-muted-foreground">
            Variant
          </label>
          <NativeSelect
            id={variantId}
            value={variantKey(orders.variant)}
            onChange={(event) => {
              const next = view.variants.find((variant) => variantKey(variant) === event.target.value);
              if (next) onVariantChange(next);
            }}
            className="w-full sm:w-56"
          >
            {view.variants.map((variant) => (
              <option key={variantKey(variant)} value={variantKey(variant)}>
                {variantLabel(variant)}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      <Section title="Current listings">
        <OrderBook orders={orders} />
      </Section>

      <Section title="Watch">
        <WatchControl key={`${item.slug}:${variantKey(orders.variant)}`} slug={item.slug} name={item.name} variant={orders.variant} watch={view.watch} />
      </Section>

      {isSet && (
        <Section title="Set or parts">
          <SetComparisonPanel key={item.slug} slug={item.slug} />
        </Section>
      )}

      <Section title="Farm or buy">
        <FarmVsBuy key={item.slug} farm={view.farm} price={price} />
      </Section>

      <Section title="Price history">
        <PriceHistory history={view.history} />
      </Section>
    </div>
  );
}
