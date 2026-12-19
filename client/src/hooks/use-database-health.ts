import { useQuery } from "@tanstack/react-query";

import { getDatabaseHealth } from "@/services/api";

export const databaseHealthQueryKey = ["database-health"] as const;

/** Live database health, polled every 30 seconds. */
export function useDatabaseHealth() {
  return useQuery({
    queryKey: databaseHealthQueryKey,
    queryFn: getDatabaseHealth,
    refetchInterval: 30_000,
  });
}
