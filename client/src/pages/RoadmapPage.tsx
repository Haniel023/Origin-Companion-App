import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function RoadmapPage() {
  return (
    <UpcomingModulePage
      moduleId="roadmap"
      phase="Phase 5 · Recommendation engine"
      planned={[
        "Parallel tracks: story, Star Chart, combat power, mastery, factions, Operator, special systems, economy and endgame",
        "Dependency graph with progress and personal goals",
        "Spoiler protection for story content",
      ]}
    />
  );
}
