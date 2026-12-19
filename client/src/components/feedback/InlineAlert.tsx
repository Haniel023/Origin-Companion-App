import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type AlertTone = "info" | "success" | "warning" | "error";

interface InlineAlertProps {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

const toneStyles: Record<AlertTone, { className: string; icon: LucideIcon }> = {
  info: { className: "border-info/25 bg-info/5 text-info", icon: Info },
  success: { className: "border-success/25 bg-success/5 text-success", icon: CheckCircle2 },
  warning: { className: "border-warning/25 bg-warning/5 text-warning", icon: AlertTriangle },
  error: { className: "border-destructive/25 bg-destructive/5 text-destructive", icon: XCircle },
};

/** Compact message inside a form or card. Errors are announced as alerts, others politely. */
export function InlineAlert({ tone, title, children, className }: InlineAlertProps) {
  const { className: toneClassName, icon: Icon } = toneStyles[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-lg border p-3 text-sm", toneClassName, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-medium">{title}</p>}
        <div className="leading-relaxed text-foreground/85">{children}</div>
      </div>
    </div>
  );
}
