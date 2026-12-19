import type { ProgressionSources } from "@origin-companion/shared";
import { BookOpen } from "lucide-react";
import { Link } from "react-router";

import { EmptyState } from "@/components/feedback/EmptyState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatRelativeTime } from "@/utils/format";

/** Shown instead of a progression view when game data has not been downloaded. */
export function GameDataRequired({ what }: { what: string }) {
  return (
    <Card className="sci-fi-panel">
      <CardContent className="space-y-4">
        <EmptyState
          icon={BookOpen}
          title="Game data needed"
          description={`${what} comes from the community game data. Download it once from the Codex; it is stored on this device.`}
        />
        <div className="flex justify-center">
          <Button asChild>
            <Link to="/codex">Open the Codex</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Where the evidence comes from, and what is missing. */
export function SourcesLine({ sources }: { sources: ProgressionSources }) {
  if (!sources.profileConnected) {
    return (
      <InlineAlert tone="info" title="No account connected">
        Without profile data nothing is shown as done. You can still mark progress yourself, or{" "}
        <Link to="/" className="underline underline-offset-2">
          connect your account
        </Link>{" "}
        for automatic evidence.
      </InlineAlert>
    );
  }

  return (
    <p className="text-xs text-muted-foreground">
      Profile data from{" "}
      {sources.profileConfirmedAt ? (
        <time dateTime={sources.profileConfirmedAt} title={formatDateTime(sources.profileConfirmedAt)}>
          {formatRelativeTime(sources.profileConfirmedAt)}
        </time>
      ) : (
        "an unknown time"
      )}
      {sources.gameDataFetchedAt && (
        <>
          {" "}· game data from{" "}
          <time dateTime={sources.gameDataFetchedAt} title={formatDateTime(sources.gameDataFetchedAt)}>
            {formatRelativeTime(sources.gameDataFetchedAt)}
          </time>
        </>
      )}
      . Your own corrections are kept when you sync.
    </p>
  );
}
