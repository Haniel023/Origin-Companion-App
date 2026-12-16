import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  Activity,
  Server,
  Database,
  RefreshCw,
  Compass,
  Target,
  Info,
  ArrowRight,
  Clock,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";

import { AppLogo } from "@/components/branding/AppLogo";

import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";

import { LoadingState } from "@/components/feedback/LoadingState";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";

import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { getServerHealth } from "@/services/api";

export default function DesignSystemPage() {
  const [progress, setProgress] = useState(65);
  const [search, setSearch] = useState("");

  const {
    data,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["server-health"],
    queryFn: getServerHealth,
    refetchInterval: 30_000,
  });

  const backendStatus = isPending
    ? "Connecting"
    : isError
      ? "Offline"
      : "Online";

  const colors = [
    { name: "Void Black", hex: "#0B0E14" },
    { name: "Deep Space", hex: "#121722" },
    { name: "Orokin Gold", hex: "#C9A86A" },
    { name: "Tenno Cyan", hex: "#55D6E8" },
    { name: "Ivory", hex: "#E8E5DE" },
    { name: "Muted Steel", hex: "#8490A3" },
  ];

  return (
    <main
      className="
        min-h-dvh bg-background
        background-grid
      "
    >
      {/* Header */}

      <header
        className="
          sticky top-0 z-20
          border-b border-border
          bg-background/90
          backdrop-blur-xl
        "
      >
        <div
          className="
            mx-auto flex max-w-7xl
            items-center justify-between
            gap-4 px-4 py-4 sm:px-6
          "
        >
          <AppLogo />

          <div className="hidden sm:block">
            <StatusBadge
              status={
                isPending
                  ? "warning"
                  : isError
                    ? "danger"
                    : "success"
              }
              label={backendStatus}
              pulse={!isPending && !isError}
            />
          </div>
        </div>
      </header>

      {/* Main content */}

      <div
        className="
          mx-auto max-w-7xl
          space-y-8 px-4 py-8
          sm:px-6 lg:py-10
          animate-fade-in-up
        "
      >
        <PageHeader
          eyebrow="Development build · Phase 1.2"
          title="Design System"
          description="
            Visual foundation and reusable components
            of Origin Companion.
          "
          actions={
            <Button
              variant="outline"
              disabled={isFetching}
              onClick={() => refetch()}
            >
              {isFetching ? (
                <LoaderCircle
                  className="size-4 animate-spin"
                />
              ) : (
                <RefreshCw className="size-4" />
              )}

              Check systems
            </Button>
          }
        />

        {/* Hero panel */}

        <section
          className="
            relative overflow-hidden
            sci-fi-panel gold-glow
            p-6 sm:p-10
          "
        >
          <div
            className="
              pointer-events-none absolute
              -right-16 -top-20
              size-80 rounded-full
              bg-primary/5 blur-3xl
            "
          />

          <div className="relative space-y-4">
            <p className="section-label text-primary">
              Personal Tenno Navigation System
            </p>

            <h2
              className="
                font-display text-4xl
                font-bold leading-tight
                tracking-wide sm:text-5xl
              "
            >
              Welcome to the{" "}
              <span className="text-primary">
                Origin System.
              </span>
            </h2>

            <p
              className="
                max-w-xl text-sm
                leading-relaxed
                text-muted-foreground
              "
            >
              Your journey. Your progression.
              Your guide to everything Warframe.
              The foundation of your personal
              companion is coming together.
            </p>

            <div className="flex flex-wrap gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button>
                    <Compass size={16} />
                    Explore components
                    <ArrowRight size={16} />
                  </Button>
                </DialogTrigger>

                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      Systems operational
                    </DialogTitle>

                    <DialogDescription>
                      The Origin Companion design
                      system is ready for development.
                    </DialogDescription>
                  </DialogHeader>

                  <div
                    className="
                      flex items-center gap-3
                      rounded-lg border
                      border-success/20
                      bg-success/5 p-4
                      text-sm text-success
                    "
                  >
                    <CheckCircle2 size={20} />

                    Dialog component is working.
                  </div>
                </DialogContent>
              </Dialog>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline">
                    <Info size={16} />
                    Phase 1.2
                  </Button>
                </TooltipTrigger>

                <TooltipContent>
                  Frontend design system
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </section>

        {/* Live system statistics */}

        <section className="space-y-4">
          <h2 className="section-label">
            System diagnostics
          </h2>

          <div
            className="
              grid grid-cols-1 gap-4
              sm:grid-cols-2
              xl:grid-cols-4
            "
          >
            <StatCard
              title="Frontend"
              value="Online"
              description="React + TypeScript"
              icon={Activity}
              accent="success"
            />

            <StatCard
              title="Backend API"
              value={backendStatus}
              description={
                data
                  ? `Version ${data.version}`
                  : "Express server"
              }
              icon={Server}
              accent={
                isError
                  ? "neutral"
                  : isPending
                    ? "warning"
                    : "success"
              }
            />

            <StatCard
              title="Server uptime"
              value={
                data
                  ? `${data.uptime}s`
                  : "—"
              }
              description="At last health check"
              icon={Clock}
              accent="cyan"
            />

            <StatCard
              title="Database"
              value="Pending"
              description="Scheduled for Phase 1.5"
              icon={Database}
              accent="warning"
            />
          </div>
        </section>

        {/* API error display */}

        {isError && (
          <Card>
            <ErrorState
              title="Backend unavailable"
              description="
                Make sure the Express server
                is running on port 3001.
              "
              onRetry={() => refetch()}
            />
          </Card>
        )}

        {/* Color palette */}

        <section className="space-y-4">
          <h2 className="section-label">
            Brand color palette
          </h2>

          <div
            className="
              grid grid-cols-2 gap-3
              sm:grid-cols-3
              lg:grid-cols-6
            "
          >
            {colors.map((color) => (
              <Card
                key={color.name}
                className="gap-0 p-3"
              >
                <div
                  className="
                    mb-3 h-16 rounded-md
                    border border-border
                  "
                  style={{
                    backgroundColor: color.hex,
                  }}
                />

                <p className="text-xs font-medium">
                  {color.name}
                </p>

                <p
                  className="
                    mt-1 font-mono text-[10px]
                    text-muted-foreground
                  "
                >
                  {color.hex}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Component showcase */}

        <section
          className="
            grid grid-cols-1 gap-4
            lg:grid-cols-2
          "
        >
          {/* Buttons */}

          <Card>
            <CardHeader>
              <CardTitle>
                Action buttons
              </CardTitle>

              <CardDescription>
                Standard interaction styles
              </CardDescription>
            </CardHeader>

            <CardContent
              className="flex flex-wrap gap-3"
            >
              <Button>
                Primary
              </Button>

              <Button variant="secondary">
                Secondary
              </Button>

              <Button variant="outline">
                Outline
              </Button>

              <Button variant="ghost">
                Ghost
              </Button>

              <Button variant="destructive">
                Destructive
              </Button>

              <Button disabled>
                Disabled
              </Button>
            </CardContent>
          </Card>

          {/* Status badges */}

          <Card>
            <CardHeader>
              <CardTitle>
                Status indicators
              </CardTitle>

              <CardDescription>
                Consistent semantic colors
              </CardDescription>
            </CardHeader>

            <CardContent
              className="flex flex-wrap gap-3"
            >
              <StatusBadge
                status="success"
                label="Completed"
              />

              <StatusBadge
                status="warning"
                label="In progress"
              />

              <StatusBadge
                status="danger"
                label="Unavailable"
              />

              <StatusBadge
                status="info"
                label="Available"
              />

              <StatusBadge
                status="neutral"
                label="Unknown"
              />
            </CardContent>
          </Card>

          {/* Progress component */}

          <Card>
            <CardHeader>
              <CardTitle>
                Progress tracking
              </CardTitle>

              <CardDescription>
                Interactive component demonstration
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div
                  className="
                    flex items-center
                    justify-between
                  "
                >
                  <span className="text-sm">
                    Sample objective
                  </span>

                  <span
                    className="
                      stat-value text-xl
                      text-primary
                    "
                  >
                    {progress}%
                  </span>
                </div>

                <Progress
                  value={progress}
                  className="h-2"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setProgress((value) =>
                      Math.max(0, value - 5)
                    )
                  }
                >
                  -5%
                </Button>

                <Button
                  size="sm"
                  onClick={() =>
                    setProgress((value) =>
                      Math.min(100, value + 5)
                    )
                  }
                >
                  +5%
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Input component */}

          <Card>
            <CardHeader>
              <CardTitle>
                Search and inputs
              </CardTitle>

              <CardDescription>
                Foundation for future search tools
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <Input
                aria-label="Sample item search"
                placeholder="Search Warframes, weapons..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />

              <p
                className="
                  text-xs text-muted-foreground
                "
              >
                {search
                  ? `Searching for: ${search}`
                  : "Enter a sample search term."}
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Feedback states */}

        <section className="space-y-4">
          <h2 className="section-label">
            Feedback components
          </h2>

          <div
            className="
              grid grid-cols-1 gap-4
              md:grid-cols-3
            "
          >
            <Card>
              <LoadingState
                title="Synchronizing"
                description="
                  Sample account synchronization
                  loading state.
                "
              />
            </Card>

            <Card>
              <EmptyState
                title="No objectives yet"
                description="
                  Your tracked objectives
                  will appear here.
                "
                icon={Target}
              />
            </Card>

            <Card>
              <ErrorState
                title="Connection interrupted"
                description="
                  Sample error feedback
                  component.
                "
              />
            </Card>
          </div>
        </section>

        {/* Skeleton components */}

        <section className="space-y-4">
          <h2 className="section-label">
            Skeleton loading preview
          </h2>

          <Card className="p-5">
            <div className="flex gap-4">
              <Skeleton className="size-14 rounded-xl" />

              <div className="flex-1 space-y-3">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          </Card>
        </section>

        {/* Footer */}

        <footer
          className="
            flex flex-col gap-2
            border-t border-border
            pt-5 text-xs
            text-muted-foreground
            sm:flex-row
            sm:justify-between
          "
        >
          <span>
            ORIGIN COMPANION · v0.1.0
          </span>

          <span>
            DESIGN SYSTEM · PHASE 1.2
          </span>
        </footer>
      </div>
    </main>
  );
}