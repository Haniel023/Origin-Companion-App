import { Link, useLocation } from "react-router";
import { Compass, LayoutDashboard } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader
        eyebrow="Error 404"
        title="Page not found"
        description="This address does not match any part of Origin Companion."
      />

      <Card className="sci-fi-panel items-center gap-5 px-6 py-10 text-center">
        <div
          className="
            flex size-14 items-center justify-center rounded-xl
            border border-border bg-muted text-muted-foreground
          "
        >
          <Compass size={26} strokeWidth={1.5} aria-hidden="true" />
        </div>

        <div className="max-w-md space-y-2">
          <p className="text-sm text-muted-foreground">Requested address</p>
          <p className="font-mono text-sm break-all text-foreground">
            {pathname}
          </p>
        </div>

        <Button asChild>
          <Link to="/">
            <LayoutDashboard aria-hidden="true" />
            Back to Overview
          </Link>
        </Button>
      </Card>
    </div>
  );
}
