import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getWorldState, refreshWorldState } from "./world-state-api";

export const worldStateKeys = { all: ["world-state"] as const };

/** The server refreshes from the source at most every two minutes; the client follows that pace while visible. */
export function useWorldState() {
  return useQuery({
    queryKey: worldStateKeys.all,
    queryFn: getWorldState,
    staleTime: 60_000,
    refetchInterval: 2 * 60_000,
  });
}

export function useRefreshWorldState() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: refreshWorldState,
    onSuccess: (view) => queryClient.setQueryData(worldStateKeys.all, view),
  });
}
