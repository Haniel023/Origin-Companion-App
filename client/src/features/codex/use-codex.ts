import { useEffect, useRef } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { accountKeys } from "@/features/account/use-account";
import { progressionKeys } from "@/features/progression/use-progression";

import { getCodexItem, getGameDataStatus, refreshGameData, searchCodex, type CodexSearchParams } from "./codex-api";

export const codexKeys = {
  status: ["codex", "status"] as const,
  search: (params: CodexSearchParams) => ["codex", "search", params] as const,
  item: (uniqueName: string) => ["codex", "item", uniqueName] as const,
};

/** Game data status; polls while a download is running and refreshes dependent views when it ends. */
export function useGameDataStatus() {
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: codexKeys.status,
    queryFn: getGameDataStatus,
    refetchInterval: (query) => (query.state.data?.refreshing ? 2_000 : false),
  });

  const refreshing = status.data?.refreshing ?? false;
  const wasRefreshing = useRef(refreshing);
  useEffect(() => {
    if (wasRefreshing.current && !refreshing) {
      void queryClient.invalidateQueries({ queryKey: ["codex", "search"] });
      void queryClient.invalidateQueries({ queryKey: ["codex", "item"] });
      void queryClient.invalidateQueries({ queryKey: progressionKeys.all });
      void queryClient.invalidateQueries({ queryKey: accountKeys.profile });
    }
    wasRefreshing.current = refreshing;
  }, [refreshing, queryClient]);

  return status;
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
