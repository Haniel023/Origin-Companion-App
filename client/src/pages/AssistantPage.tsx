import { Link } from "react-router";

import { PageHeader } from "@/components/common/PageHeader";
import { ErrorState } from "@/components/feedback/ErrorState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GuidedObjective } from "@/features/assistant/GuidedObjective";
import { SessionPlanner } from "@/features/assistant/SessionPlanner";
import { useRoadmap } from "@/features/planner/use-planner";
import { SourcesLine } from "@/features/progression/SourcesNotice";
import { getNavItem } from "@/layouts/navigation";

export default function AssistantPage() {
  const item = getNavItem("assistant");
  const roadmap = useRoadmap();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="Command Center" title="Assistant" description={item.description} />

      {roadmap.isPending ? (
        <LoadingState title="Working out your next step" />
      ) : roadmap.isError ? (
        <ErrorState title="Couldn't load your next step" description={roadmap.error.message} onRetry={() => void roadmap.refetch()} />
      ) : (
        <>
          <SourcesLine sources={roadmap.data.sources} />
          {roadmap.data.preferences.goals.length === 0 && (
            <InlineAlert tone="info" title="No goals set">
              Advice weighs every track the same.{" "}
              <Link to="/roadmap" className="underline underline-offset-2">
                Pick up to three goals on the Roadmap
              </Link>{" "}
              to steer it.
            </InlineAlert>
          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="sci-fi-panel min-w-0">
              <CardHeader>
                <CardTitle className="font-display text-lg tracking-wide">
                  <h2>Next step</h2>
                </CardTitle>
                <CardDescription>Your highest-ranked objective, explained. Pick another option below if it does not suit you.</CardDescription>
              </CardHeader>
              <CardContent>
                <GuidedObjective view={roadmap.data} />
              </CardContent>
            </Card>

            <Card className="sci-fi-panel min-w-0">
              <CardHeader>
                <CardTitle className="font-display text-lg tracking-wide">
                  <h2>Session planner</h2>
                </CardTitle>
                <CardDescription>
                  Fits ready objectives into the time you have. Requirements come first and nothing is counted twice.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SessionPlanner />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
