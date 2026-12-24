import { useState } from "react";
import type { StarChartView } from "@origin-companion/shared";
import { useSearchParams } from "react-router";
import { GitMerge, Globe, Orbit } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { ErrorState } from "@/components/feedback/ErrorState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QuestLog } from "@/features/progression/QuestLog";
import { percent } from "@/features/progression/progression-labels";
import { GameDataRequired, SourcesLine } from "@/features/progression/SourcesNotice";
import { StarChartRegions, type ChartMode } from "@/features/progression/StarChartRegions";
import { useQuestLog, useStarChart } from "@/features/progression/use-progression";
import { getNavItem } from "@/layouts/navigation";
import { formatNumber } from "@/utils/format";

export default function StarChartPage() {
  const item = getNavItem("star-chart");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "quests" ? "quests" : "chart";
  const changeTab = (value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === "quests") next.set("tab", "quests");
        else next.delete("tab");
        return next;
      },
      { replace: true }
    );

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Progression" title="Star Chart" description={item.description} />

      <Tabs value={tab} onValueChange={changeTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="chart">Star Chart</TabsTrigger>
          <TabsTrigger value="quests">Quests</TabsTrigger>
        </TabsList>
        <TabsContent value="chart" className="space-y-6">
          <ChartTab />
        </TabsContent>
        <TabsContent value="quests">
          <QuestsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ChartTab() {
  const chart = useStarChart();

  if (chart.isPending) return <LoadingState title="Loading the Star Chart" />;
  if (chart.isError) {
    return <ErrorState title="Couldn't load the Star Chart" description={chart.error.message} onRetry={() => void chart.refetch()} />;
  }
  if (!chart.data.sources.gameDataAvailable) return <GameDataRequired what="The Star Chart" />;
  return <ChartContent view={chart.data} />;
}

function QuestsTab() {
  const quests = useQuestLog();

  if (quests.isPending) return <LoadingState title="Loading quests" />;
  if (quests.isError) {
    return <ErrorState title="Couldn't load quests" description={quests.error.message} onRetry={() => void quests.refetch()} />;
  }
  if (!quests.data.sources.gameDataAvailable) return <GameDataRequired what="The quest list" />;
  return <QuestLog view={quests.data} />;
}

function ChartContent({ view }: { view: StarChartView }) {
  const [mode, setMode] = useState<ChartMode>("normal");
  const complete = mode === "normal" ? view.totals.normal : view.totals.steelPath;
  const junctions = mode === "normal" ? view.junctions.normal : view.junctions.steelPath;
  const otherTotal = view.otherMissions.reduce((sum, group) => sum + group.completed, 0);

  return (
    <>
      <SourcesLine sources={view.sources} />

      <div role="group" aria-label="Star Chart mode" className="inline-flex rounded-lg border border-border p-1">
        {(["normal", "steelPath"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={mode === value ? "default" : "ghost"}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
          >
            {value === "normal" ? "Normal" : "Steel Path"}
          </Button>
        ))}
      </div>

      {mode === "steelPath" && (
        <InlineAlert tone="info" title="Steel Path mapping is unverified">
          Steel Path records are read from the profile's tier 1 mission entries, which community tools believe mean
          Steel Path. Correct any node that looks wrong.
        </InlineAlert>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Nodes complete"
          value={`${formatNumber(complete)} / ${formatNumber(view.totals.nodes)}`}
          description={`${percent(complete, view.totals.nodes)}% ${mode === "normal" ? "normal" : "Steel Path"}`}
          icon={Globe}
          accent="gold"
        />
        <StatCard
          title="Junctions"
          value={`${formatNumber(junctions.length)} / ${formatNumber(view.junctions.knownTotal)}`}
          description="Completed junction records"
          icon={GitMerge}
          accent="cyan"
        />
        <StatCard
          title="Other missions"
          value={formatNumber(otherTotal)}
          description="Railjack, Dark Sectors and other locations"
          icon={Orbit}
          accent="neutral"
        />
      </div>

      <StarChartRegions regions={view.regions} mode={mode} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="sci-fi-panel">
          <CardHeader>
            <CardTitle className="font-display text-lg tracking-wide">
              <h2>Junctions</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {junctions.length === 0 ? (
              <p className="text-muted-foreground">No completed junctions recorded{mode === "steelPath" ? " for Steel Path" : ""}.</p>
            ) : (
              <ul className="flex flex-wrap gap-2" aria-label="Completed junctions">
                {junctions.map((junction) => (
                  <li key={junction.tag} className="rounded-md border border-border px-2 py-1">
                    {junction.label}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <CardHeader>
            <CardTitle className="font-display text-lg tracking-wide">
              <h2>About this data</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
              <li>"No record" means the profile does not list a completion. It is unknown, not proof the node is incomplete.</li>
              <li>Regions and nodes follow the community game data; mission types and factions come from its node table.</li>
              {view.otherMissions.length > 0 && (
                <li>
                  Outside the regions:{" "}
                  {view.otherMissions.map((group) => `${group.label} ${formatNumber(group.completed)}`).join(", ")}.
                </li>
              )}
              {view.unmappedTags > 0 && <li>{formatNumber(view.unmappedTags)} recorded mission tags match no known node.</li>}
              {view.unexpectedTiers.length > 0 && (
                <li>The profile also has mission tiers {view.unexpectedTiers.join(", ")}, which are kept but not interpreted.</li>
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
