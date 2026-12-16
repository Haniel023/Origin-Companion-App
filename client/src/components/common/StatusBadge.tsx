import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StatusType =
| "success"
| "warning"
| "danger"
| "info"
| "neutral";

interface StatusBadgeProps{
    status: StatusType;
    label: string;
    pulse?: boolean;
    className?: string;
}

const statusStyle: Record<StatusType, string> = {
    success:
    "border-success/20 bg-success/10 text-success",

    warning:
    "border-warning/20 bg-warning/10 text-warning",

    danger:
    "border-destructive/20 bg-destructive/10 text-destructive",

    info:
    "border-info/20 bg-info/10 text-info",

    neutral:
    "border-border bg-muted text-muted-foreground",
};

export function StatusBadge({
    status,
    label,
    pulse = false,
    className,
}: StatusBadgeProps){
    return (
        <Badge
            variant="outline"
            className={cn(
                "gap-1.5 px-2.5 py-1",
                "text-[10px] font-semibold",
                "uppercase tracking-wider",
                statusStyle[status],
                className
            )}
        >
            <span
                className={cn(
                    "size-1.5 rounded-full bg-current",
                    pulse && "animate-status-pulse"
                )}
                aria-hidden="true"
            />

            {label}
        </Badge>
    );
}