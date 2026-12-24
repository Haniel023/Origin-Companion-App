import { useEffect } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";

const UPDATE_CHECK_MS = 60 * 60_000;

/**
 * Registers the service worker (production builds only) and asks before switching to a new
 * version, so an update never reloads the page in the middle of something.
 */
export default function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      window.setInterval(() => void registration.update().catch(() => undefined), UPDATE_CHECK_MS);
    },
  });

  // The "ready offline" note is informational: let it go after a while.
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 8000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg md:inset-x-auto md:right-4 md:bottom-4 md:w-96"
    >
      {needRefresh ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2">
            <RefreshCw className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden="true" />
            <span>A new version of Origin Companion is ready. Reload when you are done with this page.</span>
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setNeedRefresh(false)}>
              Later
            </Button>
            <Button size="sm" onClick={() => void updateServiceWorker(true)}>
              Reload
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p>Origin Companion can now open without a connection. Live data still needs the server.</p>
          <Button variant="ghost" size="sm" onClick={() => setOfflineReady(false)}>
            OK
          </Button>
        </div>
      )}
    </div>
  );
}
