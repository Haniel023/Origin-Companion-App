import { cn } from "@/lib/utils";

/** Shared styling for mobile bottom-navigation tabs and the More button. */
export function bottomTabClassName(active: boolean): string {
  return cn(
    "relative flex h-full w-full flex-col items-center justify-center gap-1",
    "text-[11px] font-medium text-sidebar-foreground",
    "transition-colors hover:text-foreground",
    "focus-visible:outline-offset-[-2px]",
    active && [
      "text-primary hover:text-primary",
      "before:absolute before:inset-x-4 before:top-0 before:h-0.5",
      "before:rounded-full before:bg-primary",
    ]
  );
}
