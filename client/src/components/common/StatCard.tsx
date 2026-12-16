import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatAccent = 
| "gold"
| "cyan"
| "success"
| "warning"
| "neutral";

interface StatCardProps {
    title: string;
    value: string | number;
    description?: string;
    icon: LucideIcon;
    accent?: StatAccent;
    className?: string;
}

const accentStyles: Record<StatAccent, string> = {
    gold: "text-primary bg-primary/10",
    cyan: "text-cyan bg-cyan/10",
    success: "text-success bg-success/10",
    warning: "text-warning bg-warning/10",
    neutral: "text-muted-foreground bg-muted",
};

export function StatCard({
    title,
    value,
    description,
    icon: Icon,
    accent = "gold",
    className,
}: StatCardProps) {
    return (
        <Card
            className={cn(
                "sci-fi-panel gap-0 p-4",
                "transition-colors duration-200",
                "hover:border-primary/25",
                className
            )}
        >
            <div
                className="
                flex items-start
                justify-between gap-3
                "
            >
                <div className="min-w-0 space-y-2">
                    <p className="section-label">
                        {title}
                    </p>

                    <p
                        className="
                        stat-value text-3xl
                        text-foreground
                        "
                    >
                        {value}
                    </p>

                    {description && (
                        <p
                            className="
                            text-xs leading-relaxed
                            text-muted-foreground
                            "
                        >
                            {description}
                        </p>
                    )}
                </div>

                <div
                    className={cn(
                        "flex size-10 shrink-0",
                        "items-center justify-center",
                        "rounded-lg",
                        accentStyles[accent]
                    )}
                >
                    <Icon
                        size={19}
                        strokeWidth={1.8}
                        aria-hidden="true"
                    />
                </div>
            </div>
        </Card>
    );
}