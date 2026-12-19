import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function ProfilePage() {
  return (
    <UpcomingModulePage
      moduleId="profile"
      phase="Phase 2 · Account integration"
      planned={[
        "Mastery Rank, loadout and equipment usage",
        "Missions, quest indicators, syndicates and intrinsics where available",
        "Snapshots that keep your last good sync if a refresh fails",
      ]}
    />
  );
}
