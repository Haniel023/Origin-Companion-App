import type {
  MarketItemView,
  MarketPreferences,
  MarketSearchResult,
  MarketStatus,
  MarketVariant,
  MarketWatchEntry,
  SetComparison,
  WatchlistItem,
  WatchlistRefreshResult,
} from "@origin-companion/shared";

import { apiGet, apiSend } from "@/services/api";
import { variantParams } from "./market-format";

export interface MarketSearchParams {
  query: string;
  limit: number;
  offset: number;
}

export interface WatchUpdate {
  slug: string;
  rank: number | null;
  subtype: string | null;
  targetPrice: number | null;
}

export const getMarketStatus = () => apiGet<MarketStatus>("/api/market/status");

export const refreshMarketItems = () => apiSend<MarketStatus>("POST", "/api/market/items/refresh");

export function searchMarket({ query, limit, offset }: MarketSearchParams) {
  const params = new URLSearchParams({ q: query, limit: String(limit), offset: String(offset) });
  return apiGet<MarketSearchResult>(`/api/market/search?${params.toString()}`);
}

function variantQuery(variant: MarketVariant | null): string {
  const query = variantParams(variant).toString();
  return query ? `?${query}` : "";
}

export const getMarketItem = (slug: string, variant: MarketVariant | null) =>
  apiGet<MarketItemView>(`/api/market/item/${encodeURIComponent(slug)}${variantQuery(variant)}`, {
    // Lookups may wait for warframe.market behind other queued requests.
    signal: AbortSignal.timeout(30_000),
  });

export const getSetComparison = (slug: string) =>
  apiGet<SetComparison>(`/api/market/item/${encodeURIComponent(slug)}/set`, { signal: AbortSignal.timeout(60_000) });

export const updateMarketPreferences = (changes: Partial<MarketPreferences>) =>
  apiSend<MarketPreferences>("PUT", "/api/market/preferences", changes);

export const getWatchlist = () => apiGet<WatchlistItem[]>("/api/market/watchlist");

export const saveWatch = (update: WatchUpdate) => apiSend<MarketWatchEntry>("PUT", "/api/market/watchlist", update);

export const removeWatch = (slug: string) =>
  apiSend<{ removed: string }>("DELETE", `/api/market/watchlist/${encodeURIComponent(slug)}`);

export const refreshWatchlist = () =>
  apiSend<WatchlistRefreshResult>("POST", "/api/market/watchlist/refresh", undefined, {
    signal: AbortSignal.timeout(90_000),
  });
