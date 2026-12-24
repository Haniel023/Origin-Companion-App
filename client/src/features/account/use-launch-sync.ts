import { useEffect } from "react";

import { useAccountState, useSyncAccount } from "./use-account";

// Once per page load, also under StrictMode's double effects.
let launchHandled = false;

/** Test hook: lets each test start as a fresh page load. */
export function resetLaunchSync() {
  launchHandled = false;
}

/**
 * Requests a launch sync when the app opens, unless the known cooldown is still
 * running. The server decides again, so opening the app often never hammers the upstream.
 */
export function useLaunchSync() {
  const { data } = useAccountState();
  const { mutate } = useSyncAccount();

  useEffect(() => {
    if (launchHandled || !data) {
      return;
    }

    launchHandled = true;

    // The server enforces the cooldown too; skipping here avoids a pointless request on every page load.
    const coolingDown = data.sync.nextAllowedAt !== null && Date.parse(data.sync.nextAllowedAt) > Date.now();

    if (data.connected && data.preferences.syncOnLaunch && data.sync.liveSyncAvailable && !coolingDown) {
      mutate("launch");
    }
  }, [data, mutate]);
}
