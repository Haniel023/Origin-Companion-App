import { useRef } from "react";
import { NavLink } from "react-router-dom";
import { Ellipsis } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { itemsInGroup, moreItems, navGroups } from "@/layouts/navigation";
import { bottomTabClassName } from "@/layouts/shell/bottom-tab";
import { focusMainContent } from "@/layouts/shell/main-content";
import { cn } from "@/lib/utils";

interface MoreDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** True when the current route is one of the drawer's modules. */
  active: boolean;
}

export function MoreDrawer({ open, onOpenChange, active }: MoreDrawerProps) {
  // Set when the drawer closes because the user picked a module, so focus
  // moves to the new page instead of returning to the More button.
  const navigatedRef = useRef(false);

  function handleNavigate() {
    navigatedRef.current = true;
    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <button type="button" className={bottomTabClassName(active || open)}>
          <Ellipsis className="size-5" strokeWidth={1.8} aria-hidden="true" />
          <span>More</span>
        </button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        className="
          max-h-[85dvh] gap-0 rounded-t-2xl
          border-sidebar-border bg-sidebar
          pb-[env(safe-area-inset-bottom)]
        "
        onCloseAutoFocus={(event) => {
          if (navigatedRef.current) {
            navigatedRef.current = false;
            event.preventDefault();
            focusMainContent();
          }
        }}
      >
        <SheetHeader className="border-b border-sidebar-border pr-12">
          <SheetTitle className="font-display text-xl tracking-wide">
            More modules
          </SheetTitle>
          <SheetDescription>
            Progression, knowledge tools and settings.
          </SheetDescription>
        </SheetHeader>

        <nav
          aria-label="More modules"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4"
        >
          {navGroups.map((group) => {
            const items = itemsInGroup(moreItems, group.id);

            if (items.length === 0) {
              return null;
            }

            const headingId = `more-group-${group.id}`;

            return (
              <div key={group.id} role="group" aria-labelledby={headingId}>
                <p id={headingId} className="section-label mb-2">
                  {group.label}
                </p>

                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {items.map((item) => {
                    const Icon = item.icon;

                    return (
                      <li key={item.id}>
                        <NavLink
                          to={item.path}
                          onClick={handleNavigate}
                          className={({ isActive }) =>
                            cn(
                              "flex min-h-12 items-center gap-3 rounded-lg px-3 py-2.5",
                              "border border-sidebar-border bg-card",
                              "text-sm font-medium text-foreground",
                              "transition-colors hover:border-primary/30 hover:bg-surface-hover",
                              isActive &&
                                "border-primary/40 bg-sidebar-accent text-primary"
                            )
                          }
                        >
                          <Icon
                            className="size-4.5 shrink-0"
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
