import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Native select styled like the text inputs; accessible and dependable on mobile. */
export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-9 rounded-md border border-input bg-input/30 px-3 text-sm [color-scheme:dark] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
