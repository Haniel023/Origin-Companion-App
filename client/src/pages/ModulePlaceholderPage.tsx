import { useLocation, useNavigate } from "react-router-dom";
import { Compass, Construction } from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Card } from "@/components/ui/card";
import { findNavGroup, findNavItem } from "@/layouts/navigation";

/**
 * Temporary Phase 1.3 page for every module route, so the shell's
 * navigation can be exercised. Phase 1.4 replaces it with real pages
 * and a proper 404.
 */
export default function ModulePlaceholderPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const item = findNavItem(pathname);

  if (!item) {
    return (
      <Card key={pathname} className="animate-fade-in-up">
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="This address does not match any module."
          actionLabel="Back to Overview"
          onAction={() => navigate("/")}
        />
      </Card>
    );
  }

  const group = findNavGroup(item.group);

  return (
    <div key={pathname} className="space-y-6 animate-fade-in-up">
      <PageHeader
        eyebrow={group?.label}
        title={item.label}
        description={item.description}
        actions={<StatusBadge status="neutral" label="Not built yet" />}
      />

      <Card>
        <EmptyState
          icon={Construction}
          title={`${item.label} is not built yet`}
          description="This placeholder confirms navigation works. Module pages arrive in Phase 1.4 and features in later phases. No account data is shown here."
        />
      </Card>
    </div>
  );
}
