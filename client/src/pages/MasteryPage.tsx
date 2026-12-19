import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function MasteryPage() {
  return (
    <UpcomingModulePage
      moduleId="mastery"
      phase="Phase 4 · Progression tracking"
      planned={[
        "Mastery evidence per item, with normalized item identifiers",
        "Historical mastery kept separate from current ownership",
        "Item-specific max ranks and mastery rules",
      ]}
    />
  );
}
