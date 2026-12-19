import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * UI preferences only. Never store account data, identifiers or
 * anything personal here: it is persisted to localStorage.
 */
interface UiPreferences {
  sidebarCollapsed: boolean;
}

interface UiState extends UiPreferences {
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

export function readPersistedPreferences(value: unknown): Partial<UiPreferences> {
  if (typeof value !== "object" || value === null) {
    return {};
  }

  const { sidebarCollapsed } = value as Record<string, unknown>;

  return typeof sidebarCollapsed === "boolean" ? { sidebarCollapsed } : {};
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    }),
    {
      name: "origin-companion:ui",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): UiPreferences => ({
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      // Ignore malformed or tampered values instead of trusting them.
      merge: (persisted, current) => ({
        ...current,
        ...readPersistedPreferences(persisted),
      }),
    }
  )
);
