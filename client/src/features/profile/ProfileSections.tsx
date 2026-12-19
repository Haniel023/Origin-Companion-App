import { useState, type ReactNode } from "react";
import type { NormalizedProfile, ProfileMetadataCoverage, SnapshotSummary } from "@origin-companion/shared";
import { Link } from "react-router";
import {
  Boxes,
  EyeOff,
  History,
  Map as MapIcon,
  Sparkles,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatDateTime, formatMasteryRank, formatNumber, formatXp } from "@/utils/format";
import { sourceLabel } from "@/features/account/sync-status";
import { codexItemPath } from "@/features/codex/codex-labels";
import { FAMILY_LABELS, INTRINSIC_MAX_RANK, INTRINSIC_TREE_LABELS, tierLabel } from "./profile-labels";

interface SectionProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}

function Section({ icon: Icon, title, description, children, className }: SectionProps) {
  return (
    <Card className={cn("sci-fi-panel", className)}>
      <CardHeader className="flex flex-row items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1">
          <CardTitle className="font-display text-lg tracking-wide">
            <h2>{title}</h2>
          </CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">{children}</CardContent>
    </Card>
  );
}

function NotInProfile() {
  return <p className="text-muted-foreground">Not included in this profile data (unknown, not zero).</p>;
}

interface MasteryEvidenceProps extends Pick<NormalizedProfile, "masteryXp"> {
  metadata: ProfileMetadataCoverage;
}

export function MasteryEvidenceSection({ masteryXp, metadata }: MasteryEvidenceProps) {
  const largest = Math.max(1, ...masteryXp.families.map((family) => family.count));

  return (
    <Section
      icon={Boxes}
      title="Mastery evidence"
      description="Items with recorded XP. This shows what you have levelled, not what you own today."
    >
      {!masteryXp.available ? (
        <NotInProfile />
      ) : (
        <>
          <ul className="space-y-3" aria-label="Items with mastery XP by family">
            {masteryXp.families.map((family) => (
              <li key={family.family} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span>{FAMILY_LABELS[family.family]}</span>
                  <span className="stat-value text-base text-foreground">{formatNumber(family.count)}</span>
                </div>
                <Progress value={(family.count / largest) * 100} aria-label={`${FAMILY_LABELS[family.family]}: ${family.count} items`} />
              </li>
            ))}
          </ul>

          <div className="space-y-2">
            <h3 className="section-label">Most XP</h3>
            <ol className="divide-y divide-border rounded-lg border border-border">
              {masteryXp.topItems.map((item) => (
                <li key={item.itemType} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    {item.nameSource === "metadata" ? (
                      <Link to={codexItemPath(item.itemType)} className="block truncate text-cyan hover:underline">
                        {item.name}
                      </Link>
                    ) : (
                      <span className="block truncate" title={item.itemType}>
                        {item.name}
                      </span>
                    )}
                    <span className="block text-xs text-muted-foreground">
                      {FAMILY_LABELS[item.family]}
                      {item.maxRank !== null ? ` · max rank ${item.maxRank}` : ""}
                    </span>
                  </span>
                  <span className="stat-value shrink-0 text-sm text-foreground">{formatXp(item.xp)} XP</span>
                </li>
              ))}
            </ol>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {metadata.available ? (
              <>
                Game data matched {formatNumber(metadata.matchedItems)} of {formatNumber(metadata.totalItems)} items;
                matched names open in the Codex. Others are inferred from internal identifiers (hover to see it).
              </>
            ) : (
              <>
                Names and families are inferred from internal identifiers. Download game data in the{" "}
                <Link to="/codex" className="text-cyan hover:underline">
                  Codex
                </Link>{" "}
                for official names and max ranks.
              </>
            )}
          </p>
        </>
      )}
    </Section>
  );
}

export function MissionsSection({ missions }: Pick<NormalizedProfile, "missions">) {
  return (
    <Section
      icon={MapIcon}
      title="Mission records"
      description="Mission tags with completions in your profile. The Star Chart page maps them to nodes."
    >
      {!missions.available ? (
        <NotInProfile />
      ) : (
        <>
          <dl className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            {missions.tiers.map((tier) => (
              <div key={tier.tier ?? "standard"} className="rounded-lg border border-border p-3">
                <dt className="section-label">{tierLabel(tier.tier)}</dt>
                <dd className="mt-1">
                  <span className="stat-value text-2xl text-foreground">{formatNumber(tier.completedTags)}</span>
                  <span className="text-muted-foreground"> completed of {formatNumber(tier.recordedTags)} recorded</span>
                </dd>
              </div>
            ))}
            <div className="rounded-lg border border-border p-3">
              <dt className="section-label">Junctions completed</dt>
              <dd className="stat-value mt-1 text-2xl text-foreground">{formatNumber(missions.junctionsCompleted)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tier 1 records are believed to be Steel Path completions, but this is not
            verified yet. A mission missing from the profile is unknown, not incomplete.{" "}
            <Link to="/star-chart" className="text-cyan hover:underline">
              Open the Star Chart
            </Link>
          </p>
        </>
      )}
    </Section>
  );
}

export function SyndicatesSection({ syndicates }: Pick<NormalizedProfile, "syndicates">) {
  const [showAll, setShowAll] = useState(false);
  const active = syndicates.entries.filter((entry) => (entry.rank ?? 0) !== 0 || (entry.standing ?? 0) !== 0);
  const visible = showAll ? syndicates.entries : active;
  const hidden = syndicates.entries.length - active.length;

  return (
    <Section icon={Users} title="Syndicates" description="Rank and standing with each syndicate in your profile.">
      {!syndicates.available ? (
        <NotInProfile />
      ) : (
        <>
          {visible.length === 0 ? (
            <p className="text-muted-foreground">No syndicate has rank or standing yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {visible.map((entry) => (
                <li key={entry.tag} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate" title={entry.tag}>
                      {entry.name}
                    </span>
                    {!entry.nameVerified && (
                      <span className="block text-xs text-muted-foreground">Name from internal tag</span>
                    )}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block stat-value text-sm text-foreground">
                      Rank {entry.rank === null ? "?" : entry.rank}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {entry.standing === null ? "Standing unknown" : `${formatNumber(entry.standing)} standing`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {hidden > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setShowAll((value) => !value)}>
              {showAll ? "Hide syndicates without progress" : `Show ${hidden} without progress`}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}

export function IntrinsicsSection({ intrinsics }: Pick<NormalizedProfile, "intrinsics">) {
  const trees = (["railjack", "drifter"] as const)
    .map((tree) => ({ tree, entries: intrinsics.entries.filter((entry) => entry.tree === tree) }))
    .filter((group) => group.entries.length > 0);

  return (
    <Section icon={Sparkles} title="Intrinsics" description="Railjack and Drifter skill ranks.">
      {!intrinsics.available || trees.length === 0 ? (
        <NotInProfile />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {trees.map((group) => (
            <div key={group.tree} className="space-y-3">
              <h3 className="section-label">{INTRINSIC_TREE_LABELS[group.tree]}</h3>
              <ul className="space-y-2.5">
                {group.entries.map((entry) => (
                  <li key={entry.key} className="space-y-1">
                    <div className="flex justify-between gap-3">
                      <span>{entry.label}</span>
                      <span className="stat-value text-sm text-foreground">
                        {entry.rank}/{INTRINSIC_MAX_RANK}
                      </span>
                    </div>
                    <Progress
                      value={(Math.min(entry.rank, INTRINSIC_MAX_RANK) / INTRINSIC_MAX_RANK) * 100}
                      aria-label={`${INTRINSIC_TREE_LABELS[group.tree]} ${entry.label}: rank ${entry.rank} of ${INTRINSIC_MAX_RANK}`}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

export function UnavailableDataSection() {
  return (
    <Section
      icon={EyeOff}
      title="Not in public profile data"
      description="Shown honestly rather than guessed."
    >
      <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
        <li>Your current loadout and equipment usage</li>
        <li>Quest completion and full inventory</li>
        <li>Resources, mods and Platinum</li>
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Manual tracking for these arrives with the Progression and Inventory modules.
      </p>
    </Section>
  );
}

export function SnapshotHistorySection({ snapshots }: { snapshots: SnapshotSummary[] }) {
  return (
    <Section
      icon={History}
      title="Snapshot history"
      description="Each distinct version of your profile data stored on this computer (latest 20)."
    >
      <ol className="divide-y divide-border rounded-lg border border-border">
        {snapshots.map((snapshot, index) => {
          const previous = snapshots[index + 1];
          const rankChange =
            previous && snapshot.masteryRank !== null && previous.masteryRank !== null
              ? snapshot.masteryRank - previous.masteryRank
              : 0;

          return (
            <li key={snapshot.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2">
              <span className="min-w-0">
                <time dateTime={snapshot.capturedAt} className="block">
                  {formatDateTime(snapshot.capturedAt)}
                </time>
                <span className="block text-xs text-muted-foreground">
                  {sourceLabel(snapshot.source)}
                  {snapshot.lastConfirmedAt !== snapshot.capturedAt &&
                    ` · unchanged until ${formatDateTime(snapshot.lastConfirmedAt)}`}
                </span>
              </span>
              <span className="flex items-center gap-2">
                {index === 0 && <StatusBadge status="info" label="Current" />}
                {rankChange > 0 && <StatusBadge status="success" label={`+${rankChange} MR`} />}
                <span className="stat-value text-sm text-foreground">
                  {snapshot.masteryRank === null ? "MR ?" : `MR ${formatMasteryRank(snapshot.masteryRank).short}`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

export function ProfileWarnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;

  return (
    <Section
      icon={TriangleAlert}
      title="Data notes"
      description="Parts of the profile that could not be read. Everything else is shown as received."
    >
      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
        {warnings.map((warning) => (
          <li key={warning}>{warning}</li>
        ))}
      </ul>
    </Section>
  );
}
