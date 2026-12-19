import type {
  AccountState,
  ImportResult,
  ProfileView,
  SnapshotSummary,
  SyncPreferences,
  SyncResult,
  SyncTrigger,
} from "@origin-companion/shared";

import { apiGet, apiSend, apiSendText } from "@/services/api";

/** Live lookups can include one upstream retry, so allow longer than the default. */
const LIVE_REQUEST_TIMEOUT_MS = 60_000;

const longRequest = () => ({ signal: AbortSignal.timeout(LIVE_REQUEST_TIMEOUT_MS) });

export const getAccountState = () => apiGet<AccountState>("/api/account");

export const connectAccount = (accountId: string) =>
  apiSend<AccountState>("POST", "/api/account/connect", { accountId }, longRequest());

export const importProfile = (contents: string) =>
  apiSendText<ImportResult>("/api/account/import", contents, longRequest());

export const syncAccount = (trigger: SyncTrigger) =>
  apiSend<SyncResult>("POST", "/api/account/sync", { trigger }, longRequest());

export const disconnectAccount = () => apiSend<AccountState>("DELETE", "/api/account");

export const getProfileView = () => apiGet<ProfileView>("/api/account/profile");

export const getSnapshots = () => apiGet<SnapshotSummary[]>("/api/account/snapshots");

export const updateSyncPreferences = (changes: Partial<SyncPreferences>) =>
  apiSend<SyncPreferences>("PUT", "/api/account/preferences", changes);
