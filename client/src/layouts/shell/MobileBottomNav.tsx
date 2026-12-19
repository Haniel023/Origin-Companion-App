import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

import { DESKTOP_MEDIA_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import {
  isNavItemActive,
  mobileTabItems,
  moreItems,
} from "@/layouts/navigation";
import { bottomTabClassName } from "@/layouts/shell/bottom-tab";
import { MoreDrawer } from "@/layouts/shell/MoreDrawer";

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY);

  // The drawer is open only for the route it was opened on, so any
  // navigation (a link, or the browser's back button) closes it. It also
  // closes if the window grows to the desktop layout.
  const [moreOpenedAt, setMoreOpenedAt] = useState<string | null>(null);
  const moreOpen = !isDesktop && moreOpenedAt === pathname;
  const moreActive = moreItems.some((item) =>
    isNavItemActive(item, pathname)
  );

  return (
    <nav
      aria-label="Main navigation"
      className="
        fixed inset-x-0 bottom-0 z-30
        border-t border-sidebar-border
        bg-sidebar/95 backdrop-blur-xl
        pb-[env(safe-area-inset-bottom)]
        lg:hidden
      "
    >
      <ul className="mx-auto grid h-16 max-w-xl grid-cols-5">
        {mobileTabItems.map((item) => {
          const Icon = item.icon;

          return (
            <li key={item.id}>
              <NavLink
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) => bottomTabClassName(isActive)}
              >
                <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            </li>
          );
        })}

        <li>
          <MoreDrawer
            open={moreOpen}
            onOpenChange={(open) => setMoreOpenedAt(open ? pathname : null)}
            active={moreActive}
          />
        </li>
      </ul>
    </nav>
  );
}
