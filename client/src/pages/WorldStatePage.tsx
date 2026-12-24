import { useEffect } from "react";
import { useLocation } from "react-router";
import { Radar } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertsSection,
  ArchonHuntSection,
  BaroSection,
  CircuitSection,
  CyclesSection,
  FissuresSection,
  NightwaveSection,
  SortieSection,
  SteelPathSection,
} from "@/features/world-state/ActivitySections";
import { useWorldState } from "@/features/world-state/use-world-state";
import { WorldHighlights } from "@/features/world-state/WorldHighlights";
import { WorldStateFreshness } from "@/features/world-state/WorldStateFreshness";
import { useNow } from "@/hooks/use-now";
import { getNavItem } from "@/layouts/navigation";

export default function WorldStatePage() {
  const nav = getNavItem("world-state");
  const worldState = useWorldState();
  const now = useNow(15_000);
  const { hash } = useLocation();
  const ready = worldState.isSuccess && worldState.data.available;

  // Highlight links jump to their section once the content exists.
  useEffect(() => {
    if (!ready || !hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [ready, hash]);

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Knowledge & Tools" title="World State" description={nav.description} />

      {worldState.isPending ? (
        <LoadingState title="Loading the world state" />
      ) : worldState.isError ? (
        <ErrorState title="Couldn't load the world state" description={worldState.error.message} onRetry={() => void worldState.refetch()} />
      ) : !worldState.data.available ? (
        <Card className="sci-fi-panel">
          <CardContent className="space-y-4">
            <EmptyState
              icon={Radar}
              title="World state unavailable"
              description={worldState.data.lastError ?? "The world state has not loaded yet."}
            />
            <WorldStateFreshness view={worldState.data} now={now} />
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <Card className="sci-fi-panel">
              <CardHeader>
                <CardTitle className="font-display text-lg tracking-wide">
                  <h2>Relevant now</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <WorldHighlights highlights={worldState.data.highlights} now={now} linkBase="" />
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Chosen by fixed rules: limited-time rewards first, then weekly, daily and rotating activities. Activities your account has
                  confirmed you have not unlocked are left out here but still listed below.
                </p>
              </CardContent>
            </Card>
            <Card className="sci-fi-panel">
              <CardHeader>
                <CardTitle className="font-display text-lg tracking-wide">
                  <h2>Data</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <WorldStateFreshness view={worldState.data} now={now} />
                {worldState.data.unavailable.length > 0 && (
                  <p className="text-xs text-muted-foreground">Not in the current data: {worldState.data.unavailable.join(", ")}.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <FissuresSection view={worldState.data} now={now} />
            <div className="grid grid-cols-1 gap-4">
              <SortieSection view={worldState.data} now={now} />
              <ArchonHuntSection view={worldState.data} now={now} />
            </div>
            <CircuitSection view={worldState.data} now={now} />
            <SteelPathSection view={worldState.data} now={now} />
            <BaroSection view={worldState.data} now={now} />
            <AlertsSection view={worldState.data} now={now} />
            <NightwaveSection view={worldState.data} now={now} />
            <CyclesSection view={worldState.data} now={now} />
          </div>
        </>
      )}
    </div>
  );
}
