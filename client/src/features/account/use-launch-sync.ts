import { useEffect } from "react";

import { useAccountState, useSyncAccount } from "./use-account";

// Once per page load, also under StrictMode's double effects.
let launchHandled = false;

/** Test hook: lets each test start as a fresh page load. */
export function resetLaunchSync() {
  launchHandled = false;
}

/**
 * Requests a launch sync when the app opens. The server decides whether the
 * cooldown allows it, so opening the app often never hammers the upstream.
 */
export function useLaunchSync() {
  const { data } = useAccountState();
  const { mutate } = useSyncAccount();

  useEffect(() => {
    if (launchHandled || !data) {
      return;
    }

    launchHandled = true;

    if (data.connected && data.preferences.syncOnLaunch && data.sync.liveSyncAvailable) {
      mutate("launch");
    }
  }, [data, mutate]);
}
