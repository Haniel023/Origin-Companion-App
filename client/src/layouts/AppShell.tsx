import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";

import { findNavItem } from "@/layouts/navigation";
import { AppHeader } from "@/layouts/shell/AppHeader";
import { MAIN_CONTENT_ID } from "@/layouts/shell/main-content";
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
  const current = findNavItem(pathname);

  useEffect(() => {
    document.title = current ? `${current.label} · ${APP_NAME}` : APP_NAME;
  }, [current]);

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
        <AppHeader current={current} />

        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="
            flex-1 px-4 pt-6 outline-none
            pb-[calc(6rem_+_env(safe-area-inset-bottom))]
            sm:px-6
            lg:px-8 lg:pt-8 lg:pb-12
          "
        >
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <MobileBottomNav />
      <ScrollRestoration />
    </div>
  );
}
