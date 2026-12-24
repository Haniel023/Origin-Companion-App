import type { SessionFocus, SessionMinutes } from "@origin-companion/shared";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { SESSION_FOCUS_OPTIONS, SESSION_LENGTHS } from "@/features/assistant/session-options";

/** Session planner choices only; nothing personal is stored here. */
interface SessionPreferences {
  minutes: SessionMinutes;
  focus: SessionFocus;
}

interface SessionState extends SessionPreferences {
  setMinutes: (minutes: SessionMinutes) => void;
  setFocus: (focus: SessionFocus) => void;
}

export function readSessionPreferences(value: unknown): Partial<SessionPreferences> {
  if (typeof value !== "object" || value === null) return {};
  const { minutes, focus } = value as Record<string, unknown>;
  return {
    ...(SESSION_LENGTHS.includes(minutes as SessionMinutes) ? { minutes: minutes as SessionMinutes } : {}),
    ...(SESSION_FOCUS_OPTIONS.some((option) => option.value === focus) ? { focus: focus as SessionFocus } : {}),
  };
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      minutes: 60,
      focus: "balanced",
      setMinutes: (minutes) => set({ minutes }),
      setFocus: (focus) => set({ focus }),
    }),
    {
      name: "origin-companion:session",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): SessionPreferences => ({ minutes: state.minutes, focus: state.focus }),
      merge: (persisted, current) => ({ ...current, ...readSessionPreferences(persisted) }),
    }
  )
);
