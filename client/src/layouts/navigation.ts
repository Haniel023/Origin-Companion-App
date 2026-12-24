import {
  Award,
  BookOpen,
  Coins,
  Compass,
  Globe,
  LayoutDashboard,
  Package,
  Radar,
  Route,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type NavGroupId =
  | "command-center"
  | "progression"
  | "knowledge-tools"
  | "system";

export interface NavGroup {
  id: NavGroupId;
  label: string;
}

export type ModuleId =
  | "overview"
  | "assistant"
  | "roadmap"
  | "profile"
  | "mastery"
  | "star-chart"
  | "codex"
  | "market"
  | "world-state"
  | "inventory"
  | "settings";

export interface NavItem {
  id: ModuleId;
  label: string;
  path: string;
  icon: LucideIcon;
  group: NavGroupId;
  /** Shown as a tab in the mobile bottom navigation. */
  mobileTab: boolean;
  /** One-line purpose of the module, from the product spec. */
  description: string;
}

export const navGroups: readonly NavGroup[] = [
  { id: "command-center", label: "Command Center" },
  { id: "progression", label: "Progression" },
  { id: "knowledge-tools", label: "Knowledge & Tools" },
  { id: "system", label: "System" },
];

export const navItems: readonly NavItem[] = [
  {
    id: "overview",
    label: "Overview",
    path: "/",
    icon: LayoutDashboard,
    group: "command-center",
    mobileTab: true,
    description:
      "Account summary, next objective, session plan and sync status.",
  },
  {
    id: "assistant",
    label: "Assistant",
    path: "/assistant",
    icon: Compass,
    group: "command-center",
    mobileTab: true,
    description:
      "Personal guidance on what to do next, why and how, with a session planner.",
  },
  {
    id: "roadmap",
    label: "Roadmap",
    path: "/roadmap",
    icon: Route,
    group: "command-center",
    mobileTab: true,
    description:
      "Parallel progression tracks with dependencies, goals and spoiler protection.",
  },
  {
    id: "profile",
    label: "Profile",
    path: "/profile",
    icon: UserRound,
    group: "progression",
    mobileTab: false,
    description:
      "Mastery Rank, loadout, missions, syndicates and intrinsics where available.",
  },
  {
    id: "mastery",
    label: "Mastery",
    path: "/mastery",
    icon: Award,
    group: "progression",
    mobileTab: false,
    description:
      "Mastery evidence per item, kept separate from current ownership.",
  },
  {
    id: "star-chart",
    label: "Star Chart",
    path: "/star-chart",
    icon: Globe,
    group: "progression",
    mobileTab: false,
    description:
      "Node and junction progress for normal and Steel Path, tracked separately.",
  },
  {
    id: "codex",
    label: "Codex",
    path: "/codex",
    icon: BookOpen,
    group: "knowledge-tools",
    mobileTab: false,
    description:
      "Searchable game knowledge with acquisition, drops, sources and freshness.",
  },
  {
    id: "market",
    label: "Market",
    path: "/market",
    icon: Coins,
    group: "knowledge-tools",
    mobileTab: true,
    description:
      "Item prices, watchlist and farm-versus-buy advice with uncertainty.",
  },
  {
    id: "world-state",
    label: "World State",
    path: "/world-state",
    icon: Radar,
    group: "knowledge-tools",
    mobileTab: false,
    description:
      "Relevant live activities such as fissures, sorties, Baro and open-world cycles.",
  },
  {
    id: "inventory",
    label: "Inventory",
    path: "/inventory",
    icon: Package,
    group: "knowledge-tools",
    mobileTab: false,
    description:
      "Items and resources you record yourself, a crafting planner and what your recipes still need.",
  },
  {
    id: "settings",
    label: "Settings",
    path: "/settings",
    icon: Settings,
    group: "system",
    mobileTab: false,
    description:
      "Account configuration, refresh cooldown, preferences, backups and privacy.",
  },
];

export const mobileTabItems = navItems.filter((item) => item.mobileTab);
export const moreItems = navItems.filter((item) => !item.mobileTab);

export function itemsInGroup(
  items: readonly NavItem[],
  group: NavGroupId
): NavItem[] {
  return items.filter((item) => item.group === group);
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.path === "/") {
    return pathname === "/";
  }

  return pathname === item.path || pathname.startsWith(`${item.path}/`);
}

export function findNavItem(pathname: string): NavItem | undefined {
  return navItems.find((item) => isNavItemActive(item, pathname));
}

export function getNavItem(id: ModuleId): NavItem {
  const item = navItems.find((candidate) => candidate.id === id);

  if (!item) {
    throw new Error(`Unknown module: ${id}`);
  }

  return item;
}

export function findNavGroup(id: NavGroupId): NavGroup | undefined {
  return navGroups.find((group) => group.id === id);
}
