import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getCodexItem, getGameDataStatus, refreshGameData, searchCodex, type CodexSearchParams } from "./codex-api";

export const codexKeys = {
  status: ["codex", "status"] as const,
  search: (params: CodexSearchParams) => ["codex", "search", params] as const,
  item: (uniqueName: string) => ["codex", "item", uniqueName] as const,
};

/** Game data status; polls while a download is running. */
export function useGameDataStatus() {
  return useQuery({
    queryKey: codexKeys.status,
    queryFn: getGameDataStatus,
    refetchInterval: (query) => (query.state.data?.refreshing ? 2_000 : false),
  });
}

export function useRefreshGameData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshGameData,
    onSuccess: (status) => queryClient.setQueryData(codexKeys.status, status),
  });
}

export function useCodexSearch(params: CodexSearchParams, enabled: boolean) {
  return useQuery({
    queryKey: codexKeys.search(params),
    queryFn: () => searchCodex(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

export function useCodexItem(uniqueName: string | null) {
  return useQuery({
    queryKey: codexKeys.item(uniqueName ?? ""),
    queryFn: () => getCodexItem(uniqueName ?? ""),
    enabled: uniqueName !== null,
    staleTime: 5 * 60_000,
  });
}
