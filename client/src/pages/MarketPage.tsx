import { UpcomingModulePage } from "@/features/modules/UpcomingModulePage";

export default function MarketPage() {
  return (
    <UpcomingModulePage
      moduleId="market"
      phase="Phase 7 · Marketplace"
      planned={[
        "Item lookup with current buy and sell orders",
        "Local watchlist and price history where available",
        "Set versus parts, farm versus buy, and Platinum farming advice with uncertainty",
      ]}
    />
  );
}
