import { LoaderCircle } from "lucide-react";

interface LoadingStateProps {
    title?: string;
    description?: string;
}

export function LoadingState({
    title = "Loading data",
    description = "Please wait while we retrieve your information.",
}: LoadingStateProps){
    return (
        <div
            role="status"
            className="
                flex min-h-48 flex-col
                items-center justify-center
                gap-4 p-6 text-center
                "
        >
            <div
                className="
                    flex size-14 items-center
                    justify-center rounded-full
                    border border-primary/20
                    bg-primary/5
                "
            >
                <LoaderCircle
                    className="
                        size-7 animate-spin
                        text-primary
                    "
                    aria-hidden="true"
                />
            </div>

            <div className="space-y-1">
                <h3
                    className="
                        font-display text-xl
                        font-semibold
                    "
                >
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
        </div>
    );
}