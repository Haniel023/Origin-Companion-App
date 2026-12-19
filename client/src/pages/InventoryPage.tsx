import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function InventoryPage() {
  return (
    <UpcomingModulePage
      moduleId="inventory"
      phase="Phase 9 · Advanced tools"
      planned={[
        "Automatic evidence where available",
        "Manual tracking of equipment, mods, resources and unlocks",
        "Clear labelling: never implies access to your full private inventory",
      ]}
    />
  );
}
