import type { NormalizedProfile } from "@origin-companion/shared";
import { Award, Clock, Crosshair, Layers } from "lucide-react";

import { StatCard } from "@/components/common/StatCard";
import { formatHours, formatMasteryRank, formatNumber } from "@/utils/format";

const UNKNOWN = "—";

/** Headline account figures. Missing values show as unknown, never as zero. */
export function AccountStats({ profile }: { profile: NormalizedProfile }) {
  const rank = profile.masteryRank === null ? null : formatMasteryRank(profile.masteryRank);

  return (
    <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Mastery Rank"
        value={rank?.short ?? UNKNOWN}
        description={rank?.long ?? "Not in the profile data"}
        icon={Award}
        accent="gold"
      />
      <StatCard
        title="Time played"
        value={profile.stats.timePlayedSec === null ? UNKNOWN : formatHours(profile.stats.timePlayedSec)}
        description={profile.stats.timePlayedSec === null ? "Not in the profile data" : "Total in-game time"}
        icon={Clock}
        accent="cyan"
      />
      <StatCard
        title="Missions completed"
        value={profile.stats.missionsCompleted === null ? UNKNOWN : formatNumber(profile.stats.missionsCompleted)}
        description={profile.stats.missionsCompleted === null ? "Not in the profile data" : "All-time total"}
        icon={Crosshair}
        accent="success"
      />
      <StatCard
        title="Items with mastery XP"
        value={profile.masteryXp.available ? formatNumber(profile.masteryXp.itemCount) : UNKNOWN}
        description={
          profile.masteryXp.available ? "Ever levelled; not proof you still own them" : "Not in the profile data"
        }
        icon={Layers}
        accent="neutral"
      />
    </div>
  );
}
