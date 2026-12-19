import { Inbox, type LucideIcon, } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
    title: string;
    description?: string;
    icon?: LucideIcon;
    actionLabel?: string;
    onAction?: () => void;
}

export function EmptyState({
    title,
    description,
    icon: Icon = Inbox,
    actionLabel,
    onAction,
}: EmptyStateProps){
    return (
        <div
            className="
                flex min-h-48 flex-col
                items-center justify-center
                gap-4 p-6 text-center
                "
        >
            <div
                className="
                    flex size-14 items-center
                    justify-center rounded-xl
                    border border-border bg-muted
                    text-muted-foreground
                    "
            >
                <Icon size={26} strokeWidth={1.5} aria-hidden="true"/>
            </div>

            <div className="space-y-1">
                <h3 className="font-display text-xl">
                    {title}
                </h3>

                {description && (
                    <p
                        className="
                            max-w-sm text-xs
                            leading-relaxed
                            text-muted-foreground
                        "
                    >
                        {description}
                    </p>
                )}
            </div>

            {actionLabel && onAction && (
                <Button
                    variant="outline"
                    onClick={onAction}
                >
                    {actionLabel}
                </Button>
            )}
        </div>
    );
}