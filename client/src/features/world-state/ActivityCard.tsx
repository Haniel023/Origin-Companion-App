import type { ReactNode } from "react";
import type { ActivityAccess } from "@origin-companion/shared";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { accessBadge, formatTimeLeft } from "./world-state-format";

interface ActivityCardProps {
  id: string;
  title: string;
  now: number;
  access?: ActivityAccess | null;
  /** Shown as "Ends in …" (or "Starts in …"). */
  expiry?: string | null;
  timing?: "ends" | "starts";
  className?: string;
  children: ReactNode;
}

/** A world state section: title, access badge, time left and content. */
export function ActivityCard({ id, title, now, access, expiry, timing = "ends", className, children }: ActivityCardProps) {
  const badge = access ? accessBadge(access) : null;
  const headingId = `${id}-heading`;

  return (
    <Card id={id} aria-labelledby={headingId} role="region" className={cn("sci-fi-panel scroll-mt-24 gap-4", className)}>
      <CardHeader className="gap-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle className="font-display text-lg tracking-wide">
            <h2 id={headingId}>{title}</h2>
          </CardTitle>
          {badge && access && (
            <span title={access.label}>
              <StatusBadge status={badge.status} label={badge.label} />
            </span>
          )}
        </div>
        {(expiry || (badge && access)) && (
          <p className="text-xs text-muted-foreground">
            {expiry && (
              <time dateTime={expiry}>
                {timing === "starts" ? "Starts in " : "Ends in "}
                {formatTimeLeft(expiry, now)}
              </time>
            )}
            {expiry && badge && access && " · "}
            {badge && access && access.label}
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">{children}</CardContent>
    </Card>
  );
}
