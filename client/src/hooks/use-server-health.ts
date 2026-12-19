import { useQuery } from "@tanstack/react-query";

import { getServerHealth } from "@/services/api";

export const serverHealthQueryKey = ["server-health"] as const;

/** Live backend health, polled every 30 seconds and shared app-wide. */
export function useServerHealth() {
  return useQuery({
    queryKey: serverHealthQueryKey,
    queryFn: getServerHealth,
    refetchInterval: 30_000,
  });
}
