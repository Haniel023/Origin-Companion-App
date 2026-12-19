import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function AssistantPage() {
  return (
    <UpcomingModulePage
      moduleId="assistant"
      phase="Phase 6 · Personal assistant"
      planned={[
        "Personalized next steps that explain what to do, why and how",
        "Prerequisites and alternative farming or trading routes",
        "Estimated effort shown as ranges, never guarantees",
        "Session planner for 30, 60, 120 or 180 minutes: balanced, Platinum, mastery, power, story or relaxed",
      ]}
    />
  );
}
