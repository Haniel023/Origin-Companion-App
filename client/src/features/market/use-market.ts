import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MarketPreferences, MarketStatus, MarketVariant } from "@origin-companion/shared";

import {
  getMarketItem,
  getMarketStatus,
  getSetComparison,
  getWatchlist,
  refreshMarketItems,
  refreshWatchlist,
  removeWatch,
  saveWatch,
  searchMarket,
  updateMarketPreferences,
  type MarketSearchParams,
  type WatchUpdate,
} from "./market-api";

export const marketKeys = {
  all: ["market"] as const,
  status: ["market", "status"] as const,
  search: (params: MarketSearchParams) => ["market", "search", params] as const,
  items: ["market", "item"] as const,
  item: (slug: string, variant: MarketVariant | null) =>
    ["market", "item", slug, variant?.rank ?? null, variant?.subtype ?? null] as const,
  set: (slug: string) => ["market", "set", slug] as const,
  watchlist: ["market", "watchlist"] as const,
};

export function useMarketStatus() {
  return useQuery({ queryKey: marketKeys.status, queryFn: getMarketStatus });
}

export function useRefreshMarketItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshMarketItems,
    onSuccess: (status) => {
      queryClient.setQueryData(marketKeys.status, status);
      void queryClient.invalidateQueries({ queryKey: ["market", "search"] });
    },
  });
}

export function useMarketSearch(params: MarketSearchParams) {
  return useQuery({
    queryKey: marketKeys.search(params),
    queryFn: () => searchMarket(params),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

/** Item prices. The server caches listings for five minutes, so the client never re-polls on its own. */
export function useMarketItem(slug: string | null, variant: MarketVariant | null) {
  return useQuery({
    queryKey: marketKeys.item(slug ?? "", variant),
    queryFn: () => getMarketItem(slug ?? "", variant),
    enabled: slug !== null,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useSetComparison(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: marketKeys.set(slug),
    queryFn: () => getSetComparison(slug),
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useUpdateMarketPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<MarketPreferences>) => updateMarketPreferences(changes),
    onSuccess: (preferences) => {
      queryClient.setQueryData<MarketStatus>(marketKeys.status, (status) => (status ? { ...status, preferences } : status));
      // Prices depend on the platform; drop cached views so the next look uses the new setting.
      queryClient.removeQueries({ queryKey: marketKeys.items });
      queryClient.removeQueries({ queryKey: ["market", "set"] });
    },
  });
}

export function useWatchlist() {
  return useQuery({ queryKey: marketKeys.watchlist, queryFn: getWatchlist });
}

export function useSaveWatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: WatchUpdate) => saveWatch(update),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: marketKeys.watchlist });
      void queryClient.invalidateQueries({ queryKey: marketKeys.items });
    },
  });
}

export function useRemoveWatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => removeWatch(slug),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: marketKeys.watchlist });
      void queryClient.invalidateQueries({ queryKey: marketKeys.items });
    },
  });
}

export function useRefreshWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshWatchlist,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: marketKeys.watchlist });
      void queryClient.invalidateQueries({ queryKey: marketKeys.status });
    },
  });
}
