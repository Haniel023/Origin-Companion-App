import { isRouteErrorResponse, useRouteError } from "react-router";

import { ErrorState } from "@/components/feedback/ErrorState";
import { Card } from "@/components/ui/card";

function describeError(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    return `${error.status} ${error.statusText}`.trim();
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "An unexpected error occurred";
}

interface RouteErrorPageProps {
  /** Render standalone, for errors in the shell itself. */
  fullPage?: boolean;
}

/**
 * Route error boundary. Inside the shell it replaces only the page, so
 * navigation stays usable; `fullPage` is the last-resort fallback.
 */
export default function RouteErrorPage({ fullPage = false }: RouteErrorPageProps) {
  const error = useRouteError();

  const content = (
    <Card className="sci-fi-panel animate-fade-in-up">
      <ErrorState
        title="This page failed to load"
        description={`${describeError(error)}. Reloading usually fixes this.`}
        onRetry={() => window.location.reload()}
      />
    </Card>
  );

  if (!fullPage) {
    return content;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">{content}</div>
    </main>
  );
}
