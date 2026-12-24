import type { WorldStateView } from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";

export const getWorldState = () => apiGet<WorldStateView>("/api/world-state", { signal: AbortSignal.timeout(30_000) });

export const refreshWorldState = () =>
  apiSend<WorldStateView>("POST", "/api/world-state/refresh", undefined, { signal: AbortSignal.timeout(30_000) });
