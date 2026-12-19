import { CircleDashed } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { findNavGroup, getNavItem, type ModuleId } from "@/layouts/navigation";

interface UpcomingModulePageProps {
  moduleId: ModuleId;
  /** Roadmap milestone that delivers the module, e.g. "Phase 3 · Game knowledge". */
  phase: string;
  /** What the module will do, from the product specification. */
  planned: readonly string[];
}

/**
 * Honest page for a module that is routed but not built yet: it states what
 * is planned and when, and never shows sample data as if it were real.
 */
export function UpcomingModulePage({
  moduleId,
  phase,
  planned,
}: UpcomingModulePageProps) {
  const item = getNavItem(moduleId);
  const group = findNavGroup(item.group);
  const Icon = item.icon;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader
        eyebrow={group?.label}
        title={item.label}
        description={item.description}
        actions={<StatusBadge status="neutral" label="Not built yet" />}
      />

      <Card className="sci-fi-panel">
        <CardHeader className="flex flex-row items-start gap-4">
          <div
            className="
              flex size-12 shrink-0 items-center justify-center
              rounded-xl border border-primary/20 bg-primary/5 text-primary
            "
          >
            <Icon className="size-6" strokeWidth={1.5} aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1.5">
            <CardTitle className="font-display text-xl tracking-wide">
              Planned for {phase}
            </CardTitle>
            <CardDescription>
              This module has its route and navigation in place. It shows no
              account or game data until the features below are built.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          <h2 className="section-label mb-3">Planned capabilities</h2>

          <ul className="space-y-2.5">
            {planned.map((capability) => (
              <li
                key={capability}
                className="flex gap-3 text-sm leading-relaxed text-foreground/90"
              >
                <CircleDashed
                  className="mt-0.5 size-4 shrink-0 text-cyan"
                  aria-hidden="true"
                />
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
