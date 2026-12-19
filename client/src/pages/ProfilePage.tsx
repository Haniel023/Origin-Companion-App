import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { UserRound } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { InlineAlert } from "@/components/feedback/InlineAlert";
import { LoadingState } from "@/components/feedback/LoadingState";
import { AccountStats } from "@/features/account/AccountStats";
import { syncBadge } from "@/features/account/sync-status";
import { useAccountState, useProfileView, useSnapshots } from "@/features/account/use-account";
import {
  IntrinsicsSection,
  MasteryEvidenceSection,
  MissionsSection,
  ProfileWarnings,
  SnapshotHistorySection,
  SyndicatesSection,
  UnavailableDataSection,
} from "@/features/profile/ProfileSections";
import { getNavItem } from "@/layouts/navigation";
import { formatDateTime, formatRelativeTime } from "@/utils/format";

export default function ProfilePage() {
  const navigate = useNavigate();
  const item = getNavItem("profile");
  const account = useAccountState();
  const connected = account.data?.connected === true;
  const profileView = useProfileView(connected);
  const snapshots = useSnapshots(connected);

  const header = (actions?: ReactNode) => (
    <PageHeader eyebrow="Progression" title="Profile" description={item.description} actions={actions} />
  );

  if (account.isPending || (connected && profileView.isPending)) {
    return (
      <div className="space-y-6">
        {header()}
        <LoadingState title="Loading profile" />
      </div>
    );
  }

  if (account.isError || profileView.isError) {
    const error = account.error ?? profileView.error;
    return (
      <div className="space-y-6">
        {header()}
        <ErrorState
          title="Couldn't load your profile"
          description={error?.message}
          onRetry={() => {
            void account.refetch();
            if (connected) void profileView.refetch();
          }}
        />
      </div>
    );
  }

  if (!connected || !profileView.data) {
    return (
      <div className="space-y-6 animate-fade-in-up">
        {header(<StatusBadge status="neutral" label="No account connected" />)}
        <EmptyState
          icon={UserRound}
          title="No profile yet"
          description="Connect your account by ID or import a profile file to see your Mastery Rank, mission records, syndicates and intrinsics."
          actionLabel="Connect account"
          onAction={() => void navigate("/")}
        />
      </div>
    );
  }

  const state = account.data;
  const { profile, snapshot, stale, metadata } = profileView.data;
  const badge = syncBadge(state);

  return (
    <div className="space-y-6 animate-fade-in-up">
      {header(<StatusBadge status={badge.status} label={badge.label} />)}

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="font-display text-2xl font-semibold tracking-wide">{profile.displayName ?? "Unknown name"}</p>
        <p className="text-xs text-muted-foreground">
          Data from{" "}
          <time dateTime={snapshot.lastConfirmedAt} title={formatDateTime(snapshot.lastConfirmedAt)}>
            {formatRelativeTime(snapshot.lastConfirmedAt)}
          </time>{" "}
          · confirmed evidence from your {snapshot.source === "live" ? "public profile" : "imported file"}
        </p>
      </div>

      {stale && (
        <InlineAlert tone="warning" title="This data may be outdated">
          {state.sync.liveSyncAvailable
            ? "The last sync is more than a day old or failed. Sync from the Overview or Settings when the cooldown allows."
            : "Import a newer profile file from Settings to update it."}
        </InlineAlert>
      )}

      <AccountStats profile={profile} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <MasteryEvidenceSection masteryXp={profile.masteryXp} metadata={metadata} />
        <div className="grid grid-cols-1 content-start gap-4">
          <MissionsSection missions={profile.missions} />
          <IntrinsicsSection intrinsics={profile.intrinsics} />
        </div>
        <SyndicatesSection syndicates={profile.syndicates} />
        <div className="grid grid-cols-1 content-start gap-4">
          {snapshots.data && snapshots.data.length > 0 && <SnapshotHistorySection snapshots={snapshots.data} />}
          <UnavailableDataSection />
          <ProfileWarnings warnings={profile.warnings} />
        </div>
      </div>
    </div>
  );
}
