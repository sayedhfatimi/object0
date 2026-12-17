import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type ColorThemeId,
  cycleThemeItem,
  DEFAULT_COLOR_THEME,
  getColorTheme,
  isColorThemeId,
  resolveVariant,
  THEME_STORE_KEY,
  type ThemeMode,
  type ThemeVariant,
} from "@/lib/colorThemes";

export type Theme = ThemeMode;

interface ThemeState {
  /** The user's mode choice: System follows the OS. */
  theme: Theme;
  /** The colour theme drawn in the chosen mode. */
  colorTheme: ColorThemeId;
  /** Cycles System → Light → Dark; a no-op under a single-variant theme. */
  toggle: () => void;
  setTheme: (theme: Theme) => void;
  setColorTheme: (colorTheme: ColorThemeId) => void;
}

type PersistedTheme = Pick<ThemeState, "theme" | "colorTheme">;

function isThemeMode(value: unknown): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}

/**
 * The mode from a payload saved before v3: v2 and v1 (`{ theme }`) and the
 * daisyUI names before them (`light-nord`, `dark-dim`) hold light or dark.
 * Anything else is dark, as in v1.5.0.
 */
function migrateTheme(old: unknown): Theme {
  // A valid mode stays as it is (e.g. a later version's "system").
  if (isThemeMode(old)) return old;
  return old === "light-nord" ? "light" : "dark";
}

/**
 * Keys earlier versions leave behind: v1.5.0 writes object0-ui on every
 * launch (the platform lookup); v1.2.0 to v1.5.0 write object0-share-history
 * on every launch (clearing it while history isn't persisted); any version
 * writes object0-tabs once a bucket is opened.
 */
export const UPGRADE_SIGNAL_KEYS = [
  "object0-ui",
  "object0-share-history",
  "object0-tabs",
] as const;

/**
 * The mode when no theme is saved. A v1.5.0 user who never changed the
 * theme saved none and saw dark, so they stay Dark (owner, 2026-12-17); a
 * fresh install starts on System. index.html's start-up script applies the
 * same rule before first paint.
 */
export function unsavedThemeMode(storage: Pick<Storage, "getItem">): Theme {
  return UPGRADE_SIGNAL_KEYS.some((key) => storage.getItem(key) !== null)
    ? "dark"
    : "system";
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const hasSavedTheme = readStorage(THEME_STORE_KEY) !== null;
const firstRunMode: Theme = hasSavedTheme
  ? "system"
  : unsavedThemeMode({ getItem: readStorage });

function readColorTheme(value: unknown): ColorThemeId {
  return isColorThemeId(value) ? value : DEFAULT_COLOR_THEME;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      // A fresh install follows the OS, as FleetDeck does; an upgrader
      // without a saved theme stays dark (see unsavedThemeMode).
      theme: firstRunMode,
      colorTheme: DEFAULT_COLOR_THEME,
      toggle: () =>
        set((s) => ({
          theme: cycleThemeItem(s.theme, getColorTheme(s.colorTheme)).next,
        })),
      setTheme: (theme) => set({ theme }),
      setColorTheme: (colorTheme) => set({ colorTheme }),
    }),
    {
      name: THEME_STORE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state): PersistedTheme => ({
        theme: state.theme,
        colorTheme: state.colorTheme,
      }),
      // v0: daisyUI names; v1: `{ theme }`; v2 adds `colorTheme`; v3 adds
      // the System mode. Every earlier payload holds light or dark.
      migrate: (persisted): PersistedTheme => {
        const old = persisted as Partial<Record<keyof PersistedTheme, unknown>>;
        return {
          theme: migrateTheme(old?.theme),
          colorTheme: readColorTheme(old?.colorTheme),
        };
      },
      merge: (persisted, current) => {
        const saved = persisted as Partial<PersistedTheme> | undefined;
        return {
          ...current,
          theme: isThemeMode(saved?.theme) ? saved.theme : current.theme,
          colorTheme: readColorTheme(saved?.colorTheme ?? current.colorTheme),
        };
      },
      version: 3,
    },
  ),
);

// Save the first-run decision now: zustand writes only on a change, and the
// app writes object0-ui on every launch, so an unsaved System would read as
// an upgrade (Dark) on the next launch.
if (!hasSavedTheme) {
  useThemeStore.setState({ theme: firstRunMode });
}

/** The variant on screen, from the mode, the OS preference and the colour theme. */
export function resolvedVariantOf(
  state: Pick<ThemeState, "theme" | "colorTheme">,
  prefersDark: boolean,
): ThemeVariant {
  return resolveVariant(
    getColorTheme(state.colorTheme),
    state.theme,
    prefersDark,
  );
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribePrefersDark(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function readPrefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    !!window.matchMedia &&
    window.matchMedia(DARK_QUERY).matches
  );
}

/** The OS light/dark preference, updated live. */
export function usePrefersDark(): boolean {
  return useSyncExternalStore(
    subscribePrefersDark,
    readPrefersDark,
    () => false,
  );
}

/** The light/dark variant actually shown, for components that draw by it. */
export function useResolvedTheme(): ThemeVariant {
  const prefersDark = usePrefersDark();
  const theme = useThemeStore((s) => s.theme);
  const colorTheme = useThemeStore((s) => s.colorTheme);
  return resolvedVariantOf({ theme, colorTheme }, prefersDark);
}
