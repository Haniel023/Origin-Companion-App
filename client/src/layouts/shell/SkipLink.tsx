import type { MouseEvent } from "react";

import {
  focusMainContent,
  MAIN_CONTENT_ID,
} from "@/layouts/shell/main-content";

export function SkipLink() {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    // Move focus without adding a hash to the router-managed URL.
    event.preventDefault();
    focusMainContent();
  }

  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      onClick={handleClick}
      className="
        sr-only focus:not-sr-only
        focus:fixed focus:top-3 focus:left-3 focus:z-60
        focus:rounded-md focus:bg-primary
        focus:px-4 focus:py-2
        focus:text-sm focus:font-semibold
        focus:text-primary-foreground
      "
    >
      Skip to main content
    </a>
  );
}
