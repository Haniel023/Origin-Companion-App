import { Suspense, useEffect, useRef } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router";

import { LoadingState } from "@/components/feedback/LoadingState";
import { useLaunchSync } from "@/features/account/use-launch-sync";
import { useRouteMeta } from "@/hooks/use-route-meta";
import { AppHeader } from "@/layouts/shell/AppHeader";
import {
  focusMainContent,
  MAIN_CONTENT_ID,
} from "@/layouts/shell/main-content";
import { MobileBottomNav } from "@/layouts/shell/MobileBottomNav";
import { Sidebar } from "@/layouts/shell/Sidebar";
import { SkipLink } from "@/layouts/shell/SkipLink";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const APP_NAME = "ORIGIN COMPANION";

/**
 * Permanent responsive layout: desktop sidebar (lg and up), sticky header,
 * mobile bottom navigation with a More drawer (below lg), and the routed page.
 */
export function AppShell() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const { pathname } = useLocation();
  const meta = useRouteMeta();
  const title = meta?.title;

  useLaunchSync();

  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);

  // After client-side navigation, move focus to the new page so keyboard and
  // screen reader users start there. Not on first load, so the skip link
  // stays the first Tab stop. Comparing paths (not a "mounted" flag) keeps
  // StrictMode's double-invoked effects from stealing focus on load.
  const lastPathname = useRef(pathname);
  useEffect(() => {
    if (lastPathname.current !== pathname) {
      lastPathname.current = pathname;
      focusMainContent();
    }
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background background-grid">
      <SkipLink />
      <Sidebar />

      <div
        className={cn(
          "flex min-h-dvh min-w-0 flex-col",
          "transition-[padding] duration-200 ease-out",
          collapsed ? "lg:pl-18" : "lg:pl-64"
        )}
      >
        <AppHeader title={title ?? APP_NAME} group={meta?.group} />

        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          aria-label={title}
          className="
            flex-1 px-4 pt-6 outline-none
            pb-[calc(6rem_+_env(safe-area-inset-bottom))]
            sm:px-6
            lg:px-8 lg:pt-8 lg:pb-12
          "
        >
          <div className="mx-auto w-full max-w-7xl">
            <Suspense
              fallback={
                <LoadingState title="Loading page" description="Preparing this module." />
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      <MobileBottomNav />
      <ScrollRestoration />
    </div>
  );
}
