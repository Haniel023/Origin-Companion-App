import { useCallback, useSyncExternalStore } from "react";

/** Subscribes to a CSS media query, e.g. "(min-width: 64rem)". */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    [query]
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
}

/** Matches Tailwind's `lg` breakpoint, where the desktop sidebar appears. */
export const DESKTOP_MEDIA_QUERY = "(min-width: 64rem)";
