import type { ReactNode } from "react";

interface PageHeaderProps{
    title: string;
    description?: string;
    eyebrow?: string;
    actions?: ReactNode;
}

export function PageHeader({
    title,
    description,
    eyebrow,
    actions,
}: PageHeaderProps) {
    return (
        <div className="space-y-4">
            <div
                className="
                flex flex-col gap-4
                sm:flex-row sm:items-center
                sm:justify-between
                "
            >
                <div className="space-y-1">
                    {eyebrow && (
                        <p className="section-label">
                            {eyebrow}
                        </p>
                    )}

                    <h1
                        className="
                        font-display text-3x1
                        font-bold tracking-wide
                        sm:text-4x1
                        "
                    >
                        {title}
                    </h1>

                    {description && (
                        <p
                            className="
                            text-sm leading-relaxed
                            text-muted-foreground
                            "
                        >
                            {description}
                        </p>
                    )}
                </div>

                {actions && (
                    <div
                        className="
                        flex shrink-0 flex-wrap
                        items-center gap-2
                        "
                    >
                        {actions}
                    </div>
                )}
            </div>

            <div className="gold-divider"/>
        </div>
    );
}