import type { AccountState, NormalizedProfile, ProfileItemXp, ProfileView, SnapshotSummary } from "@origin-companion/shared";

/** Synthetic account data for tests; no real identifiers. */
export const PREFERENCES = { syncOnLaunch: true, cooldownMinutes: 120 };

export const DISCONNECTED: AccountState = {
  connected: false,
  account: null,
  sync: {
    status: "never",
    errorCode: null,
    lastAttemptAt: null,
    lastSuccessAt: null,
    nextAllowedAt: null,
    liveSyncAvailable: false,
    stale: false,
    latestSnapshot: null,
  },
  preferences: PREFERENCES,
};

export const SNAPSHOT: SnapshotSummary = {
  id: "snap-1",
  source: "live",
  capturedAt: "2026-12-19T09:00:00.000Z",
  lastConfirmedAt: "2026-12-19T09:00:00.000Z",
  displayName: "SampleTenno",
  masteryRank: 12,
};

export function connectedState(overrides: Partial<AccountState["sync"]> = {}): AccountState {
  return {
    connected: true,
    account: {
      accountIdMasked: "0123…4567",
      displayName: "SampleTenno",
      masteryRank: 12,
      connectedVia: "live",
      connectedAt: "2026-12-18T09:00:00.000Z",
    },
    sync: {
      status: "ok",
      errorCode: null,
      lastAttemptAt: "2026-12-19T09:00:00.000Z",
      lastSuccessAt: "2026-12-19T09:00:00.000Z",
      nextAllowedAt: null,
      liveSyncAvailable: true,
      stale: false,
      latestSnapshot: SNAPSHOT,
      ...overrides,
    },
    preferences: PREFERENCES,
  };
}

const TOP_ITEMS: ProfileItemXp[] = [
  {
    itemType: "/Lotus/Powersuits/Cowgirl/MesaPrime",
    name: "Mesa Prime",
    nameSource: "identifier",
    family: "warframe",
    maxRank: null,
    xp: 1_600_000,
  },
  {
    itemType: "/Lotus/Weapons/Tenno/Rifle/StartingRifle",
    name: "Starting Rifle",
    nameSource: "identifier",
    family: "weapon",
    maxRank: null,
    xp: 900_000,
  },
];

export const PROFILE: NormalizedProfile = {
  displayName: "SampleTenno",
  masteryRank: 12,
  stats: {
    missionsCompleted: 321,
    missionsFailed: null,
    missionsQuit: null,
    missionsInterrupted: null,
    timePlayedSec: null,
    deaths: null,
  },
  masteryXp: {
    available: true,
    itemCount: 2,
    totalXp: 2_500_000,
    families: [
      { family: "warframe", count: 1, totalXp: 1_600_000 },
      { family: "weapon", count: 1, totalXp: 900_000 },
    ],
    topItems: TOP_ITEMS,
    items: TOP_ITEMS,
  },
  missions: {
    available: true,
    tiers: [
      { tier: null, recordedTags: 4, completedTags: 3 },
      { tier: 1, recordedTags: 1, completedTags: 1 },
    ],
    junctionsCompleted: 1,
    entries: [
      { tag: "EarthToVenusJunction", tier: null, completes: 1 },
      { tag: "SolNode27", tier: null, completes: 3 },
      { tag: "SolNode63", tier: null, completes: 1 },
      { tag: "SolNode85", tier: null, completes: 0 },
      { tag: "SolNode27", tier: 1, completes: 2 },
    ],
  },
  syndicates: {
    available: true,
    entries: [
      { tag: "CetusSyndicate", name: "Ostrons", nameVerified: true, standing: 12_000, rank: 2 },
      { tag: "RadioLegion3Syndicate", name: "Radio Legion 3", nameVerified: false, standing: 0, rank: 0 },
    ],
  },
  intrinsics: {
    available: true,
    entries: [{ key: "LPS_PILOTING", tree: "railjack", label: "Piloting", rank: 5 }],
  },
  warnings: [],
};

export const NO_METADATA: ProfileView["metadata"] = { available: false, matchedItems: 0, totalItems: 2, fetchedAt: null };

export const PROFILE_VIEW: ProfileView = { profile: PROFILE, snapshot: SNAPSHOT, stale: false, metadata: NO_METADATA };
