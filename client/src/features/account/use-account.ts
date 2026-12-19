import type { AccountState } from "@origin-companion/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { progressionKeys } from "@/features/progression/use-progression";
import {
  connectAccount,
  disconnectAccount,
  getAccountState,
  getProfileView,
  getSnapshots,
  importProfile,
  syncAccount,
  updateSyncPreferences,
} from "./account-api";

export const accountKeys = {
  all: ["account"] as const,
  state: ["account", "state"] as const,
  profile: ["account", "profile"] as const,
  snapshots: ["account", "snapshots"] as const,
};

export function useAccountState() {
  return useQuery({ queryKey: accountKeys.state, queryFn: getAccountState });
}

export function useProfileView(enabled: boolean) {
  return useQuery({ queryKey: accountKeys.profile, queryFn: getProfileView, enabled });
}

export function useSnapshots(enabled: boolean) {
  return useQuery({ queryKey: accountKeys.snapshots, queryFn: getSnapshots, enabled });
}

/** Stores the new state and refreshes the data derived from it. */
function applyState(queryClient: QueryClient, state: AccountState) {
  queryClient.setQueryData(accountKeys.state, state);
  // Progression views combine profile evidence with game data and manual entries.
  void queryClient.invalidateQueries({ queryKey: progressionKeys.all });

  if (state.connected) {
    void queryClient.invalidateQueries({ queryKey: accountKeys.profile });
    void queryClient.invalidateQueries({ queryKey: accountKeys.snapshots });
  } else {
    queryClient.removeQueries({ queryKey: accountKeys.profile });
    queryClient.removeQueries({ queryKey: accountKeys.snapshots });
  }
}

export function useConnectAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: connectAccount,
    onSuccess: (state) => applyState(queryClient, state),
  });
}

export function useImportProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importProfile,
    onSuccess: (result) => applyState(queryClient, result.state),
  });
}

export function useSyncAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: syncAccount,
    onSuccess: (result) => applyState(queryClient, result.state),
  });
}

export function useDisconnectAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disconnectAccount,
    onSuccess: (state) => applyState(queryClient, state),
  });
}

export function useUpdateSyncPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSyncPreferences,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.state }),
  });
}
