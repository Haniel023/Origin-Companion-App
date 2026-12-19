import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  HardDrive,
  Palette,
  UserRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getNavItem } from "@/layouts/navigation";

export default function SettingsPage() {
  const item = getNavItem("settings");

  return (
    <div className="space-y-6 animate-fade-in-up">
      <PageHeader eyebrow="System" title="Settings" description={item.description} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card id="account" className="sci-fi-panel">
          <SettingsCardHeader
            icon={UserRound}
            title="Account"
            badge={<StatusBadge status="neutral" label="Not connected" />}
            description="Account setup arrives in Phase 2."
          />
          <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              Planned options are an account ID lookup or importing a profile
              export stored on your device. Origin Companion will never ask for
              your password or session cookies.
            </p>
            <p>Refresh cooldown and sync settings will appear here too.</p>
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <SettingsCardHeader
            icon={HardDrive}
            title="Stored on this device"
            description="What Origin Companion keeps in this browser."
          />
          <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            <p>
              Only one interface preference: whether the sidebar is collapsed.
              It is kept in local storage under{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                origin-companion:ui
              </code>
              .
            </p>
            <p>No account or personal data is stored yet.</p>
          </CardContent>
        </Card>

        <Card className="sci-fi-panel">
          <SettingsCardHeader
            icon={Palette}
            title="Preferences"
            description="Arriving with the features they control."
          />
          <CardContent className="text-sm leading-relaxed text-muted-foreground">
            Spoiler protection, backups and privacy controls are planned
            alongside the roadmap, account and data features.
          </CardContent>
        </Card>

        {import.meta.env.DEV && (
          <Card className="sci-fi-panel border-dashed">
            <SettingsCardHeader
              icon={Wrench}
              title="Developer"
              badge={<StatusBadge status="info" label="Dev build only" />}
              description="Hidden from production builds."
            />
            <CardContent>
              <Button asChild variant="outline">
                <Link to="/dev/design-system">Open design system preview</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

interface SettingsCardHeaderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  badge?: ReactNode;
}

function SettingsCardHeader({
  icon: Icon,
  title,
  description,
  badge,
}: SettingsCardHeaderProps) {
  return (
    <CardHeader className="flex flex-row items-start gap-3">
      <div
        className="
          flex size-10 shrink-0 items-center justify-center
          rounded-lg bg-muted text-muted-foreground
        "
      >
        <Icon className="size-5" strokeWidth={1.8} aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="font-display text-lg tracking-wide">
            <h2>{title}</h2>
          </CardTitle>
          {badge}
        </div>
        <CardDescription>{description}</CardDescription>
      </div>
    </CardHeader>
  );
}
