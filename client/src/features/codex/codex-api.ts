import type { CodexItemDetail, CodexSearchResult, GameDataStatus } from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";

export interface CodexSearchParams {
  query: string;
  category: string | null;
  limit: number;
  offset: number;
}

export const getGameDataStatus = () => apiGet<GameDataStatus>("/api/codex/status");

export const refreshGameData = () => apiSend<GameDataStatus>("POST", "/api/codex/refresh");

export function searchCodex({ query, category, limit, offset }: CodexSearchParams) {
  const params = new URLSearchParams({ q: query, limit: String(limit), offset: String(offset) });
  if (category) params.set("category", category);
  return apiGet<CodexSearchResult>(`/api/codex/search?${params.toString()}`);
}

export const getCodexItem = (uniqueName: string) =>
  apiGet<CodexItemDetail>(`/api/codex/item?${new URLSearchParams({ id: uniqueName }).toString()}`);
