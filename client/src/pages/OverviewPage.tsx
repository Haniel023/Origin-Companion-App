import type { AccountState } from "@origin-companion/shared";
import { Link } from "react-router";
import {
  CalendarClock,
  FileJson,
  Radar,
  RefreshCw,
  Settings,
  ShieldCheck,
  Target,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AccountStats } from "@/features/account/AccountStats";
import { ConnectAccountPanel } from "@/features/account/ConnectAccountPanel";
import { syncBadge } from "@/features/account/sync-status";
import { SyncStatusPanel } from "@/features/account/SyncStatusPanel";
import { useAccountState, useProfileView } from "@/features/account/use-account";
import { SessionPlanPanel } from "@/features/assistant/SessionPlanPanel";
import { NextObjectivePanel } from "@/features/planner/NextObjectivePanel";

export default function OverviewPage() {
  const account = useAccountState();

  if (account.isPending) {
    return <LoadingState title="Loading your account" />;
  }

  if (account.isError) {
    return (
      <ErrorState
        title="Couldn't load your account"
        description={account.error.message}
        onRetry={() => void account.refetch()}
      />
    );
  }

  return account.data.connected ? <ConnectedOverview state={account.data} /> : <ConnectOverview />;
}

/** Before any account exists: explain, and offer both ways to connect. */
function ConnectOverview() {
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
          className="pointer-events-none absolute -top-20 -right-16 size-80 rounded-full bg-primary/5 blur-3xl"
        />

        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-5">
            <div className="space-y-3">
              <p className="section-label text-primary">Getting started</p>
              <h2
                id="connect-account-heading"
                className="font-display text-3xl leading-tight font-bold tracking-wide sm:text-4xl"
              >
                Connect your Warframe account
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Recommendations, session plans and progress tracking are built from
                your own account. Until an account is connected, Origin Companion
                shows no player data.
              </p>
            </div>

            <ul className="space-y-2.5 text-sm">
              <ConnectFact icon={ShieldCheck}>
                It never asks for your password or session cookies.
              </ConnectFact>
              <ConnectFact icon={FileJson}>
                Look up your public profile by account ID, or import a saved profile
                file instead.
              </ConnectFact>
              <ConnectFact icon={RefreshCw}>
                Data stays on this computer; live syncs respect a cooldown you control.
              </ConnectFact>
            </ul>

            <Button asChild variant="outline">
              <Link to="/settings">
                <Settings aria-hidden="true" />
                Account settings
              </Link>
            </Button>
          </div>

          <ConnectAccountPanel />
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
            status="Roadmap open"
            description="Browse the roadmap now; connecting your account ranks it from your own progress."
            to="/roadmap"
          />
          <OverviewPanel
            icon={CalendarClock}
            title="Session plan"
            status="Assistant open"
            description="Fit objectives into 30 to 180 minutes; connecting your account makes the plan personal."
            to="/assistant"
          />
          <OverviewPanel icon={Radar} title="Live activities" status="Phase 8" description="Fissures, sorties and other activities relevant to you." />
          <OverviewPanel icon={RefreshCw} title="Sync status" status="Never synced" description="Last successful sync and refresh cooldown." />
        </div>
      </section>
    </div>
  );
}

function ConnectedOverview({ state }: { state: AccountState }) {
  const profileView = useProfileView(true);
  const badge = syncBadge(state);
  const name = state.account?.displayName ?? "Your account";

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader
        eyebrow="Command Center"
        title="Overview"
        description={`Welcome back, ${name}.`}
        actions={<StatusBadge status={badge.status} label={badge.label} />}
      />

      {profileView.isPending ? (
        <LoadingState title="Loading profile data" />
      ) : profileView.isError ? (
        <ErrorState
          title="Couldn't load profile data"
          description={profileView.error.message}
          onRetry={() => void profileView.refetch()}
        />
      ) : (
        <AccountStats profile={profileView.data.profile} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="sci-fi-panel">
          <CardHeader>
            <CardTitle className="font-display text-lg tracking-wide">
              <h2>Sync status</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SyncStatusPanel state={state} />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4">
          <NextObjectivePanel />
          <SessionPlanPanel />
          <OverviewPanel icon={Radar} title="Live activities" status="Phase 8" description="Relevant fissures, sorties and rotations arrive in Phase 8." />
        </div>
      </div>

      <Button asChild variant="outline">
        <Link to="/profile">
          <UserRound aria-hidden="true" />
          View full profile
        </Link>
      </Button>
    </div>
  );
}

function ConnectFact({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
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
  /** Makes the title a link to an available page. */
  to?: string;
}

function OverviewPanel({ icon: Icon, title, status, description, to }: OverviewPanelProps) {
  return (
    <Card className="sci-fi-panel gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>
        <StatusBadge status="neutral" label={status} />
      </div>

      <div className="space-y-1">
        <h3 className="font-display text-lg font-semibold tracking-wide">
          {to ? (
            <Link to={to} className="underline-offset-2 hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </Card>
  );
}
