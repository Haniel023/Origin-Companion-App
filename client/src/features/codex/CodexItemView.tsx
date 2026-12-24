import type { ReactNode } from "react";
import type { CodexDrop, CodexItemDetail } from "@origin-companion/shared";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { BuildBasics } from "@/features/inventory/BuildBasics";
import { CodexInventoryActions } from "@/features/inventory/CodexInventoryActions";
import { formatDateTime } from "@/utils/format";
import { categoryLabel, codexItemPath, formatChance } from "./codex-labels";

/** Full Codex entry: identity, stats, effects, acquisition and sources. */
export function CodexItemView({ item }: { item: CodexItemDetail }) {
  return (
    <article className="space-y-5" aria-labelledby="codex-item-title">
      <header className="space-y-2">
        <p className="section-label">
          {categoryLabel(item.category)}
          {item.type && item.type !== item.category ? ` · ${item.type}` : ""}
        </p>
        <h2 id="codex-item-title" className="font-display text-2xl font-bold tracking-wide sm:text-3xl">
          {item.name}
        </h2>
        {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
        <div className="flex flex-wrap gap-2">
          {item.isPrime && <StatusBadge status="warning" label="Prime" />}
          {item.vaulted === true && <StatusBadge status="neutral" label="Vaulted" />}
          {item.tradable && <StatusBadge status="info" label="Tradable" />}
          {item.masterable && <StatusBadge status="success" label={`Masterable · rank ${item.maxRank ?? "?"}`} />}
          {item.masteryReq !== null && item.masteryReq > 0 && (
            <StatusBadge status="neutral" label={`Requires MR ${item.masteryReq}`} />
          )}
        </div>
        {item.description && <p className="text-sm leading-relaxed text-foreground/85">{item.description}</p>}
        <CodexInventoryActions uniqueName={item.uniqueName} name={item.name} craftable={item.components.length > 0} />
      </header>

      {item.stats.length > 0 && (
        <Block title="Stats">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {item.stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="stat-value text-base text-foreground">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}

      {item.maxRankEffects.length > 0 && (
        <Block title={`At max rank${item.maxRank !== null ? ` (${item.maxRank})` : ""}`}>
          <ul className="space-y-1 text-sm">
            {item.maxRankEffects.map((effect, index) => (
              <li key={index}>{effect}</li>
            ))}
          </ul>
        </Block>
      )}

      {item.abilities.length > 0 && (
        <Block title="Abilities">
          <ul className="space-y-3 text-sm">
            {item.abilities.map((ability) => (
              <li key={ability.name}>
                <p className="font-medium">{ability.name}</p>
                {ability.description && <p className="text-muted-foreground">{ability.description}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {item.relicRewards.length > 0 && (
        <Block title="Relic rewards (chance at this refinement)">
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {item.relicRewards.map((reward) => (
              <li key={`${reward.name}-${reward.chance}`} className="flex items-center justify-between gap-3 px-3 py-2">
                {reward.uniqueName ? (
                  <Link to={codexItemPath(reward.uniqueName)} className="min-w-0 truncate text-cyan hover:underline">
                    {reward.name}
                  </Link>
                ) : (
                  <span className="min-w-0 truncate">{reward.name}</span>
                )}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {reward.rarity ?? "?"} · {formatChance(reward.chance)}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {item.totalDrops > 0 && (
        <Block title="Where it drops">
          <DropTable drops={item.drops} total={item.totalDrops} />
        </Block>
      )}

      {item.components.length > 0 && (
        <Block title="Components">
          <ul className="space-y-3">
            {item.components.map((component) => (
              <li key={component.uniqueName} className="rounded-lg border border-border p-3 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <Link to={codexItemPath(component.uniqueName)} className="font-medium text-cyan hover:underline">
                    {component.name}
                  </Link>
                  <span className="text-xs text-muted-foreground">× {component.count.toLocaleString("en-US")}</span>
                </div>
                {component.totalDrops > 0 ? (
                  <div className="mt-2">
                    <DropTable drops={component.drops} total={component.totalDrops} compact />
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">No drop locations listed (crafted, bought or a reward).</p>
                )}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {item.usedIn.length > 0 && (
        <Block title="Used in">
          <ul className="flex flex-wrap gap-2 text-sm">
            {item.usedIn.map((parent) => (
              <li key={parent.uniqueName}>
                <Link
                  to={codexItemPath(parent.uniqueName)}
                  className="inline-flex rounded-md border border-border px-2 py-1 text-cyan hover:border-cyan/50"
                >
                  {parent.name}
                </Link>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <BuildBasics uniqueName={item.uniqueName} category={item.category} />

      <footer className="space-y-1 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          Source: {item.source.name}
          {item.source.ref && item.source.ref !== "master" ? ` @ ${item.source.ref.slice(0, 7)}` : ""}
          {item.source.fetchedAt ? `, downloaded ${formatDateTime(item.source.fetchedAt)}` : ""}.
          {item.releaseDate ? ` Released ${item.releaseDate}.` : ""}
        </p>
        <p className="break-all font-mono text-[11px]">{item.uniqueName}</p>
        {item.wikiUrl && (
          <a
            href={item.wikiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-cyan hover:underline"
          >
            Open on the Warframe Wiki
            <ExternalLink className="size-3" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
      </footer>
    </article>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="section-label">{title}</h3>
      {children}
    </section>
  );
}

function DropTable({ drops, total, compact = false }: { drops: CodexDrop[]; total: number; compact?: boolean }) {
  return (
    <div className="space-y-1">
      <table className="w-full text-left text-xs">
        <thead className="sr-only">
          <tr>
            <th scope="col">Location</th>
            {!compact && <th scope="col">Rarity</th>}
            <th scope="col">Chance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {drops.map((drop, index) => (
            <tr key={`${drop.location}-${index}`}>
              <td className="py-1.5 pr-2 align-top">{drop.location}</td>
              {!compact && <td className="py-1.5 pr-2 align-top text-muted-foreground">{drop.rarity ?? "—"}</td>}
              <td className="stat-value py-1.5 text-right align-top text-foreground">{formatChance(drop.chance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > drops.length && (
        <p className="text-xs text-muted-foreground">
          Showing the {drops.length} best of {total} locations.
        </p>
      )}
    </div>
  );
}
