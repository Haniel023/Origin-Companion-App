import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function WorldStatePage() {
  return (
    <UpcomingModulePage
      moduleId="world-state"
      phase="Phase 8 · World state"
      planned={[
        "Fissures, sorties, Archon Hunts, Nightwave, Baro and Steel Path",
        "Open-world cycles and events",
        "Expiry times and stale-data indicators",
      ]}
    />
  );
}
