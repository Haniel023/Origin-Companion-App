import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function StarChartPage() {
  return (
    <UpcomingModulePage
      moduleId="star-chart"
      phase="Phase 4 · Progression tracking"
      planned={[
        "Mission identifiers mapped to verified nodes",
        "Junction progress",
        "Normal and Steel Path tracked separately; unknown is never shown as incomplete",
      ]}
    />
  );
}
