import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  ArchiveRestore,
  HardDrive,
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
import { BackupPanel } from "@/features/backup/BackupPanel";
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
              <span className="text-foreground">In this browser:</span> whether
              the sidebar is collapsed and your last session plan choice (length
              and focus), in local storage under{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                origin-companion:ui
              </code>{" "}
              and{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                origin-companion:session
              </code>
              . The installed app also keeps a copy of its own files for starting
              offline; it never stores your account data.
            </p>
            <p>
              <span className="text-foreground">In the local server database:</span>{" "}
              the connected account, up to 20 profile snapshots, the live-lookup
              request history, downloaded game data, the market item list and price
              snapshots, the last world state, and what you entered yourself
              (manual progress, goals, preferences, watchlist, inventory and
              crafting plan). Disconnecting deletes the account and its snapshots;
              what you entered stays until you clear or replace it.
            </p>
            <p>
              <span className="text-foreground">Sent to Warframe:</span> only your
              account ID, when a live lookup runs. Game data, market prices and the
              world state are downloaded without sending anything about you.
            </p>
            <ClearManualProgressButton />
          </CardContent>
        </Card>

        <Card id="backup" className="sci-fi-panel">
          <SettingsCardHeader
            icon={ArchiveRestore}
            title="Backup"
            description="Keep what you entered, or move it to another device."
          />
          <CardContent>
            <BackupPanel />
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
