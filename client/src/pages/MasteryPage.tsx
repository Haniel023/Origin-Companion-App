import type { MasteryView } from "@origin-companion/shared";
import { Award, Gauge, Hourglass, Layers } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { categoryLabel } from "@/features/codex/codex-labels";
import { MasteryChecklist } from "@/features/progression/MasteryChecklist";
import { percent } from "@/features/progression/progression-labels";
import { GameDataRequired, SourcesLine } from "@/features/progression/SourcesNotice";
import { useMastery } from "@/features/progression/use-progression";
import { getNavItem } from "@/layouts/navigation";
import { formatNumber } from "@/utils/format";

export default function MasteryPage() {
  const item = getNavItem("mastery");
  const mastery = useMastery();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Progression" title="Mastery" description={item.description} />

      {mastery.isPending ? (
        <LoadingState title="Loading mastery" />
      ) : mastery.isError ? (
        <ErrorState title="Couldn't load mastery" description={mastery.error.message} onRetry={() => void mastery.refetch()} />
      ) : !mastery.data.sources.gameDataAvailable ? (
        <GameDataRequired what="The mastery checklist" />
      ) : (
        <MasteryContent view={mastery.data} />
      )}
    </div>
  );
}

function MasteryContent({ view }: { view: MasteryView }) {
  const { totals, points, rank } = view;
  const known = points.equipment + (points.intrinsics ?? 0) + (points.junctions ?? 0);

  return (
    <>
      <SourcesLine sources={view.sources} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Mastered"
          value={`${formatNumber(totals.mastered)} / ${formatNumber(totals.items)}`}
          description={`${percent(totals.mastered, totals.items)}% of tracked items`}
          icon={Award}
          accent="gold"
        />
        <StatCard
          title="In progress"
          value={formatNumber(totals.inProgress)}
          description="Levelled, below max rank"
          icon={Hourglass}
          accent="warning"
        />
        <StatCard
          title="Equipment mastery"
          value={formatNumber(points.equipment)}
          description={`of ${formatNumber(points.equipmentMax)} from tracked items (estimate)`}
          icon={Layers}
          accent="cyan"
        />
        <StatCard
          title="Mastery Rank"
          value={rank ? rank.currentLabel : "—"}
          description={rank ? `${rank.nextLabel} at ${formatNumber(rank.nextThreshold)} mastery` : "Connect an account to see it"}
          icon={Gauge}
          accent="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="sci-fi-panel min-w-0">
          <CardHeader>
            <CardTitle className="font-display text-lg tracking-wide">
              <h2>Checklist</h2>
            </CardTitle>
            <CardDescription>
              Every masterable item in the game data. Status comes from profile XP unless you correct it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MasteryChecklist items={view.items} categories={view.categories.map((entry) => entry.category)} />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 content-start gap-4">
          {rank && (
            <Card className="sci-fi-panel">
              <CardHeader>
                <CardTitle className="font-display text-lg tracking-wide">
                  <h2>Next rank</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  Your profile shows <strong>{rank.currentLabel}</strong>. {rank.nextLabel} needs{" "}
                  <strong>{formatNumber(rank.nextThreshold)}</strong> total mastery.
                </p>
                <p className="text-muted-foreground">
                  Sources this app can count add up to at least {formatNumber(known)}: equipment {formatNumber(points.equipment)}
                  {points.intrinsics !== null && `, intrinsics ${formatNumber(points.intrinsics)}`}
                  {points.junctions !== null && `, junctions ${formatNumber(points.junctions)}`}. Star Chart nodes,
                  Steel Path and untracked items also count, so your real total is higher.
                </p>
              </CardContent>
            </Card>
          )}

          <Card className="sci-fi-panel">
            <CardHeader>
              <CardTitle className="font-display text-lg tracking-wide">
                <h2>By category</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm" aria-label="Mastered items by category">
                {view.categories.map((entry) => (
                  <li key={entry.category} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span>{categoryLabel(entry.category)}</span>
                      <span className="stat-value text-sm text-foreground">
                        {formatNumber(entry.mastered)} / {formatNumber(entry.total)}
                      </span>
                    </div>
                    <Progress
                      value={percent(entry.mastered, entry.total)}
                      aria-label={`${categoryLabel(entry.category)}: ${entry.mastered} of ${entry.total} mastered`}
                    />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="sci-fi-panel">
            <CardHeader>
              <CardTitle className="font-display text-lg tracking-wide">
                <h2>How this is worked out</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
                <li>Mastery XP shows what you levelled, not what you own now.</li>
                <li>
                  Ranks come from XP: 500 × rank² for weapons, 1,000 × rank² for Warframes, companions and vehicles.
                  Weapons give 100 mastery per rank, the others 200 (Warframe Wiki).
                </li>
                <li>
                  Ranks above 30 (Kuva, Tenet, Coda weapons, Necramechs) need Forma and are not read from XP. Mark them
                  mastered once they reach 40.
                </li>
                <li>
                  The list follows the community game data. Amps, some modular parts and items it does not mark as
                  masterable are not tracked
                  {view.untrackedXpItems > 0 && ` (${formatNumber(view.untrackedXpItems)} items with XP are outside the list)`}.
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
