import { Link } from "react-router";
import {
  CalendarClock,
  FileJson,
  Hourglass,
  Radar,
  RefreshCw,
  Settings,
  ShieldCheck,
  Target,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Connect-account state. No account integration exists yet (Phase 2), so
 * the Overview shows what will appear here instead of any player data.
 */
export default function OverviewPage() {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader
        eyebrow="Command Center"
        title="Overview"
        description="Your next steps at a glance, once your account is connected."
        actions={<StatusBadge status="neutral" label="No account connected" />}
      />

      <section
        aria-labelledby="connect-account-heading"
        className="relative overflow-hidden sci-fi-panel gold-glow p-6 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="
            pointer-events-none absolute -top-20 -right-16
            size-80 rounded-full bg-primary/5 blur-3xl
          "
        />

        <div className="relative max-w-2xl space-y-5">
          <div className="space-y-3">
            <p className="section-label text-primary">Getting started</p>

            <h2
              id="connect-account-heading"
              className="font-display text-3xl leading-tight font-bold tracking-wide sm:text-4xl"
            >
              Connect your Warframe account
            </h2>

            <p className="text-sm leading-relaxed text-muted-foreground">
              Recommendations, session plans and progress tracking are built
              from your own account. Until an account is connected, Origin
              Companion shows no player data.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm">
            <ConnectFact icon={ShieldCheck}>
              It will never ask for your password or session cookies.
            </ConnectFact>
            <ConnectFact icon={FileJson}>
              Planned options: account ID lookup or importing a profile export
              stored on your device.
            </ConnectFact>
            <ConnectFact icon={Hourglass}>
              Account setup arrives in Phase 2.
            </ConnectFact>
          </ul>

          <Button asChild>
            <Link to="/settings">
              <Settings aria-hidden="true" />
              Account settings
            </Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="overview-panels-heading" className="space-y-4">
        <h2 id="overview-panels-heading" className="section-label">
          Available after connecting
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <OverviewPanel
            icon={Target}
            title="Next objective"
            status="Needs account"
            description="Your highest-impact next step, with why and how."
          />
          <OverviewPanel
            icon={CalendarClock}
            title="Session plan"
            status="Needs account"
            description="Objectives fitted to a 30 to 180 minute session."
          />
          <OverviewPanel
            icon={Radar}
            title="Live activities"
            status="Phase 8"
            description="Fissures, sorties and other activities relevant to you."
          />
          <OverviewPanel
            icon={RefreshCw}
            title="Sync status"
            status="Never synced"
            description="Last successful sync and refresh cooldown."
          />
        </div>
      </section>
    </div>
  );
}

interface ConnectFactProps {
  icon: LucideIcon;
  children: string;
}

function ConnectFact({ icon: Icon, children }: ConnectFactProps) {
  return (
    <li className="flex gap-3 leading-relaxed text-foreground/90">
      <Icon className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

interface OverviewPanelProps {
  icon: LucideIcon;
  title: string;
  status: string;
  description: string;
}

function OverviewPanel({
  icon: Icon,
  title,
  status,
  description,
}: OverviewPanelProps) {
  return (
    <Card className="sci-fi-panel gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div
          className="
            flex size-10 shrink-0 items-center justify-center
            rounded-lg bg-muted text-muted-foreground
          "
        >
          <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>

        <StatusBadge status="neutral" label={status} />
      </div>

      <div className="space-y-1">
        <h3 className="font-display text-lg font-semibold tracking-wide">
          {title}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </Card>
  );
}
