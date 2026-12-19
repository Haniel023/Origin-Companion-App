import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function CodexPage() {
  return (
    <UpcomingModulePage
      moduleId="codex"
      phase="Phase 3 · Game knowledge"
      planned={[
        "Search Warframes, weapons, mods, Arcanes, resources, quests, syndicates and game systems",
        "Acquisition paths and drop sources",
        "Source attribution and data freshness on every entry",
      ]}
    />
  );
}
