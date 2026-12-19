import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  HardDrive,
  Palette,
  RefreshCw,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConnectedAccountSettings, SyncPreferencesForm } from "@/features/account/AccountSettings";
import { ConnectAccountPanel } from "@/features/account/ConnectAccountPanel";
import { syncBadge } from "@/features/account/sync-status";
import { useAccountState } from "@/features/account/use-account";
import { ClearManualProgressButton } from "@/features/progression/ClearManualProgress";
import { getNavItem } from "@/layouts/navigation";

export default function SettingsPage() {
  const item = getNavItem("settings");
  const account = useAccountState();
  const state = account.data;
  const badge = state ? syncBadge(state) : null;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="System" title="Settings" description={item.description} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card id="account" className="sci-fi-panel lg:row-span-2">
          <SettingsCardHeader
            icon={UserRound}
            title="Account"
            badge={badge && <StatusBadge status={badge.status} label={badge.label} />}
            description="Origin Companion never asks for your password or session cookies."
          />
          <CardContent>
            {account.isPending ? (
              <LoadingState title="Loading account" />
            ) : account.isError ? (
              <ErrorState
                title="Couldn't load your account"
                description={account.error.message}
                onRetry={() => void account.refetch()}
              />
            ) : account.data.connected ? (
              <ConnectedAccountSettings state={account.data} />
            ) : (
              <ConnectAccountPanel />
            )}
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <SettingsCardHeader
            icon={RefreshCw}
            title="Sync"
            description="When Origin Companion refreshes your profile data."
          />
          <CardContent>
            {state ? (
              <SyncPreferencesForm preferences={state.preferences} />
            ) : (
              <p className="text-sm text-muted-foreground">Available once the server responds.</p>
            )}
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <SettingsCardHeader
            icon={HardDrive}
            title="Stored on this device"
            description="Nothing leaves your computer except live profile lookups."
          />
          <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              <span className="text-foreground">In this browser:</span> one
              interface preference (whether the sidebar is collapsed), in local
              storage under{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                origin-companion:ui
              </code>
              .
            </p>
            <p>
              <span className="text-foreground">In the local server database:</span>{" "}
              the connected account, up to 20 profile snapshots, sync settings,
              the live-lookup request history, downloaded game data and progress
              you marked by hand. Disconnecting deletes the account and its
              snapshots; manual progress stays until you clear it.
            </p>
            <p>
              <span className="text-foreground">Sent to Warframe:</span> only your
              account ID, when a live lookup runs. Game data is downloaded from
              GitHub without sending anything about you.
            </p>
            <ClearManualProgressButton />
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <SettingsCardHeader
            icon={Palette}
            title="Preferences"
            description="Arriving with the features they control."
          />
          <CardContent className="text-sm leading-relaxed text-muted-foreground">
            Spoiler protection, backups and privacy controls are planned
            alongside the roadmap, account and data features.
          </CardContent>
        </Card>

        {import.meta.env.DEV && (
          <Card className="sci-fi-panel border-dashed">
            <SettingsCardHeader
              icon={Wrench}
              title="Developer"
              badge={<StatusBadge status="info" label="Dev build only" />}
              description="Hidden from production builds."
            />
            <CardContent>
              <Button asChild variant="outline">
                <Link to="/dev/design-system">Open design system preview</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

interface SettingsCardHeaderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: ReactNode;
}

function SettingsCardHeader({
  icon: Icon,
  title,
  description,
  badge,
}: SettingsCardHeaderProps) {
  return (
    <CardHeader className="flex flex-row items-start gap-3">
      <div
        className="
          flex size-10 shrink-0 items-center justify-center
          rounded-lg bg-muted text-muted-foreground
        "
      >
        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="font-display text-lg tracking-wide">
            <h2>{title}</h2>
          </CardTitle>
          {badge}
        </div>
        <CardDescription>{description}</CardDescription>
      </div>
    </CardHeader>
  );
}
