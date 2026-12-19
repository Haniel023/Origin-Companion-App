import { AppLogo } from "@/components/branding/AppLogo";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useServerHealth } from "@/hooks/use-server-health";
import { findNavGroup, type NavItem } from "@/layouts/navigation";

interface AppHeaderProps {
  /** The module for the current route, if any. */
  current: NavItem | undefined;
}

export function AppHeader({ current }: AppHeaderProps) {
  const group = current ? findNavGroup(current.group) : undefined;

  return (
    <header
      className="
        sticky top-0 z-20
        border-b border-border
        bg-background/85 backdrop-blur-xl
        pt-[env(safe-area-inset-top)]
      "
    >
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <AppLogo compact className="lg:hidden" />

        <div className="min-w-0 flex-1">
          {group && (
            <p className="section-label hidden truncate sm:block">
              {group.label}
            </p>
          )}

          <p className="truncate font-display text-lg leading-tight font-semibold">
            {current?.label ?? "Page not found"}
          </p>
        </div>

        <BackendStatus />
      </div>
    </header>
  );
}

function BackendStatus() {
  const { isPending, isError } = useServerHealth();

  const status = isPending ? "warning" : isError ? "danger" : "success";
  const label = isPending
    ? "Connecting"
    : isError
      ? "API offline"
      : "API online";

  return (
    <div role="status" className="shrink-0">
      <StatusBadge
        status={status}
        label={label}
        pulse={!isPending && !isError}
      />
    </div>
  );
}
