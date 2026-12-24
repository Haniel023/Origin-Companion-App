import { ExternalLink } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { useBuildGuide } from "./use-inventory";

const GUIDE_CATEGORIES = new Set(["Warframes", "Primary", "Secondary", "Melee"]);

/** General build advice for a Warframe or weapon: principles, core mods and whether you recorded them. */
export function BuildBasics({ uniqueName, category }: { uniqueName: string; category: string }) {
  const supported = GUIDE_CATEGORIES.has(category);
  const guide = useBuildGuide(uniqueName, supported);

  if (!supported || !guide.isSuccess || guide.data === null) return null;
  const { data } = guide;

  return (
    <section className="space-y-3" aria-labelledby="build-basics-heading">
      <h3 id="build-basics-heading" className="section-label">
        Build basics · {data.kindLabel}
      </h3>
      <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
        {data.principles.map((principle) => (
          <li key={principle}>{principle}</li>
        ))}
      </ul>
      {data.mods.length > 0 && (
        <ul className="divide-y divide-border text-sm" aria-label="Core mods">
          {data.mods.map((mod) => (
            <li key={mod.uniqueName} className="flex flex-wrap items-start justify-between gap-2 py-1.5">
              <div className="min-w-0">
                <p>
                  <span className="font-medium">{mod.name}</span> <span className="text-xs text-muted-foreground">· {mod.role}</span>
                </p>
                {mod.effect && <p className="text-xs text-muted-foreground">{mod.effect}</p>}
              </div>
              {mod.owned === true ? <StatusBadge status="success" label="In your inventory" /> : <StatusBadge status="neutral" label="Not recorded" />}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        General advice from fixed rules, not a tuned build for this item. “Not recorded” only means your inventory here does not list the mod.{" "}
        {data.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 && " · "}
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-cyan hover:underline">
              {source.label}
              <ExternalLink className="size-3" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </span>
        ))}
      </p>
    </section>
  );
}
