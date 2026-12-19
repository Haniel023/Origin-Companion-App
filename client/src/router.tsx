import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { createBrowserRouter, type RouteObject } from "react-router";

import type { RouteMeta } from "@/hooks/use-route-meta";
import { AppShell } from "@/layouts/AppShell";
import {
  findNavGroup,
  navItems,
  type ModuleId,
  type NavItem,
} from "@/layouts/navigation";
import RouteErrorPage from "@/pages/RouteErrorPage";

type LazyPage = LazyExoticComponent<ComponentType>;

// Each page is its own chunk, loaded on first visit.
const modulePages: Record<ModuleId, LazyPage> = {
  overview: lazy(() => import("@/pages/OverviewPage")),
  assistant: lazy(() => import("@/pages/AssistantPage")),
  roadmap: lazy(() => import("@/pages/RoadmapPage")),
  profile: lazy(() => import("@/pages/ProfilePage")),
  mastery: lazy(() => import("@/pages/MasteryPage")),
  "star-chart": lazy(() => import("@/pages/StarChartPage")),
  codex: lazy(() => import("@/pages/CodexPage")),
  market: lazy(() => import("@/pages/MarketPage")),
  "world-state": lazy(() => import("@/pages/WorldStatePage")),
  inventory: lazy(() => import("@/pages/InventoryPage")),
  settings: lazy(() => import("@/pages/SettingsPage")),
};

function moduleRoute(item: NavItem): RouteObject {
  const Page = modulePages[item.id];
  const handle: RouteMeta = {
    title: item.label,
    group: findNavGroup(item.group)?.label,
  };

  if (item.path === "/") {
    return { index: true, element: <Page />, handle };
  }

  return { path: item.path.slice(1), element: <Page />, handle };
}

// Development-only routes. `import.meta.env.DEV` is replaced with `false` in
// production builds, so these pages are left out of the bundle entirely.
function devRoutes(): RouteObject[] {
  if (!import.meta.env.DEV) {
    return [];
  }

  const DesignSystemPage = lazy(() => import("@/pages/DesignSystemPage"));
  const handle: RouteMeta = { title: "Design System", group: "Development" };

  return [
    { path: "dev/design-system", element: <DesignSystemPage />, handle },
  ];
}

function notFoundRoute(): RouteObject {
  const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
  const handle: RouteMeta = { title: "Page not found" };

  return { path: "*", element: <NotFoundPage />, handle };
}

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    // Last resort: the shell itself failed to render.
    errorElement: <RouteErrorPage fullPage />,
    children: [
      {
        // Page-level errors render inside the shell, keeping navigation usable.
        errorElement: <RouteErrorPage />,
        children: [
          ...navItems.map(moduleRoute),
          ...devRoutes(),
          notFoundRoute(),
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
