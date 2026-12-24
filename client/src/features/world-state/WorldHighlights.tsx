import type { WorldHighlight } from "@origin-companion/shared";
import { Link } from "react-router";

import { StatusBadge } from "@/components/common/StatusBadge";
import { formatTimeLeft } from "./world-state-format";

const KIND_LABEL: Record<WorldHighlight["kind"], { label: string; status: "warning" | "info" | "neutral" | "success" }> = {
  limited: { label: "Limited time", status: "warning" },
  weekly: { label: "Weekly", status: "info" },
  daily: { label: "Daily", status: "success" },
  rotation: { label: "Rotating", status: "neutral" },
};

interface WorldHighlightsProps {
  highlights: WorldHighlight[];
  now: number;
  limit?: number;
  /** Links point to sections on the World State page; on that page they jump in place. */
  linkBase?: string;
}

export function WorldHighlights({ highlights, now, limit, linkBase = "/world-state" }: WorldHighlightsProps) {
  const visible = highlights.filter((highlight) => !highlight.expiry || Date.parse(highlight.expiry) > now || highlight.timing === "starts");
  const shown = limit ? visible.slice(0, limit) : visible;

  if (shown.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing time-limited right now.</p>;
  }

  return (
    <ul className="space-y-2" aria-label="Relevant now">
      {shown.map((highlight) => {
        const kind = KIND_LABEL[highlight.kind];
        return (
          <li key={highlight.id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-background/40 p-3">
            <div className="min-w-0 space-y-0.5">
              <Link to={`${linkBase}#${highlight.section}`} className="block font-medium hover:text-primary">
                {highlight.title}
              </Link>
              <p className="text-xs leading-relaxed text-muted-foreground">{highlight.detail}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <StatusBadge status={kind.status} label={kind.label} />
              {highlight.expiry && (
                <time dateTime={highlight.expiry} className="text-xs text-muted-foreground tabular-nums">
                  {highlight.timing === "starts" ? "in " : ""}
                  {formatTimeLeft(highlight.expiry, now)}
                  {highlight.timing === "ends" ? " left" : ""}
                </time>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
