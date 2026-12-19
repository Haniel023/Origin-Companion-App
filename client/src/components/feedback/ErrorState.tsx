import { AlertTriangle, RefreshCw, } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
    title?: string;
    description?: string;
    onRetry?: () => void;
}

export function ErrorState({
    title = "Unable to load data",
    description = "An unexpected error occurred. Please try again.",
    onRetry,
}: ErrorStateProps){
    return (
        <div
            role="alert"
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
                    border border-destructive/20
                    bg-destructive/10
                    text-destructive
                "
            >
                <AlertTriangle
                    size={26}
                    strokeWidth={1.5}
                    aria-hidden="true"
                />
            </div>

            <div className="space-y-1">
                <h3 className="font-display text-xl">
                    {title}
                </h3>

                <p
                    className="
                        max-w-sm text-xs
                        leading-relaxed
                        text-muted-foreground
                    "
                >
                    {description}
                </p>
            </div>

            {onRetry && (
                <Button
                    variant="outline"
                    onClick={onRetry}
                >
                    <RefreshCw size={14} aria-hidden="true"/>
                    Try again
                </Button>
            )}
        </div>
    );
}