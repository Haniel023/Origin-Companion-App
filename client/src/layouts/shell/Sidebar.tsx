import { NavLink, useLocation } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { AppLogo } from "@/components/branding/AppLogo";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  isNavItemActive,
  itemsInGroup,
  navGroups,
  navItems,
  type NavItem,
} from "@/layouts/navigation";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";

const SIDEBAR_ID = "app-sidebar";

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  const toggleButton = (
    <Button
      type="button"
      variant="ghost"
      size={collapsed ? "icon" : "sm"}
      onClick={toggleSidebar}
      aria-controls={SIDEBAR_ID}
      aria-expanded={!collapsed}
      aria-label={toggleLabel}
      className={cn(
        "text-sidebar-foreground hover:text-foreground",
        !collapsed && "w-full justify-start"
      )}
    >
      {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      {!collapsed && <span>Collapse sidebar</span>}
    </Button>
  );

  return (
    <aside
      id={SIDEBAR_ID}
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden flex-col",
        "border-r border-sidebar-border bg-sidebar",
        "transition-[width] duration-200 ease-out lg:flex",
        collapsed ? "w-18" : "w-64"
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center",
          "border-b border-sidebar-border",
          collapsed ? "justify-center px-2" : "px-4"
        )}
      >
        <AppLogo compact={collapsed} />
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav aria-label="Main navigation" className="space-y-5 px-3 py-4">
          {navGroups.map((group, index) => {
            const headingId = `sidebar-group-${group.id}`;

            return (
              <div key={group.id} role="group" aria-labelledby={headingId}>
                <p
                  id={headingId}
                  className={cn(
                    "section-label mb-2 px-3",
                    collapsed && "sr-only"
                  )}
                >
                  {group.label}
                </p>

                {collapsed && index > 0 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-3 h-px w-6 bg-sidebar-border"
                  />
                )}

                <ul className="space-y-1">
                  {itemsInGroup(navItems, group.id).map((item) => (
                    <li key={item.id}>
                      <SidebarLink item={item} collapsed={collapsed} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      <div
        className={cn(
          "shrink-0 border-t border-sidebar-border p-3",
          collapsed && "flex justify-center"
        )}
      >
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{toggleButton}</TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              {toggleLabel}
            </TooltipContent>
          </Tooltip>
        ) : (
          toggleButton
        )}
      </div>
    </aside>
  );
}

interface SidebarLinkProps {
  item: NavItem;
  collapsed: boolean;
}

function SidebarLink({ item, collapsed }: SidebarLinkProps) {
  const Icon = item.icon;
  const { pathname } = useLocation();

  // Resolved here rather than through NavLink's className/children render
  // functions: TooltipTrigger's Slot (asChild) would stringify a function
  // className. NavLink still sets aria-current="page" itself.
  const isActive = isNavItemActive(item, pathname);

  const link = (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      className={cn(
        "relative flex h-10 items-center gap-3 rounded-lg px-3",
        "text-sm font-medium text-sidebar-foreground",
        "transition-colors hover:bg-surface-hover hover:text-foreground",
        "focus-visible:outline-offset-0",
        collapsed && "justify-center px-0",
        isActive && [
          "bg-sidebar-accent text-sidebar-accent-foreground",
          "before:absolute before:inset-y-2 before:left-0 before:w-0.5",
          "before:rounded-full before:bg-sidebar-primary",
        ]
      )}
    >
      <Icon
        className={cn("size-4.5 shrink-0", isActive && "text-sidebar-primary")}
        strokeWidth={1.8}
        aria-hidden="true"
      />
      <span className={cn("truncate", collapsed && "sr-only")}>
        {item.label}
      </span>
    </NavLink>
  );

  if (!collapsed) {
    return link;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}
