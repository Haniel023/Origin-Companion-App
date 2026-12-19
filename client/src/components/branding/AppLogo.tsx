import { Orbit } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppLogoProps{
    compact?: boolean;
    className?: string;
}

export function AppLogo({
    compact = false,
    className,
}: AppLogoProps) {
    return (
        <div
            className={cn(
                "flex items-center gap-3",
                className
            )}
        >
            <div
                className={cn(
                    "flex size-11 shrink-0",
                    "items-center justify-center",
                    "rounded-xl border border-primary/30",
                    "bg-primary/5 text-primary",
                    "gold-glow"
                )}
            >
                <Orbit
                    size={26}
                    strokeWidth={1.5}
                    aria-hidden="true"
                />
            </div>

            {!compact && (
                <div className="min-w-0">
                    <p
                        className={cn(
                            "font-display text-lg font-bold",
                            "leading-none tracking-wider",
                            "whitespace-nowrap text-primary"
                        )}
                    >
                        ORIGIN COMPANION
                    </p>

                    <p
                        className={cn(
                            "mt-1 text-[9px]",
                            "tracking-[0.16em]",
                            "text-muted-foreground"
                        )}
                    >
                        TENNO NAVIGATION SYSTEM
                    </p>
                </div>
            )}
        </div>
    )
}