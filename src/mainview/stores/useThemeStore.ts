import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type ColorThemeId,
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
  /** The user's light/dark choice. */
  theme: Theme;
  /** The colour theme drawn on top of the light/dark choice. */
  colorTheme: ColorThemeId;
  toggle: () => void;
  setTheme: (theme: Theme) => void;
  setColorTheme: (colorTheme: ColorThemeId) => void;
}

type PersistedTheme = Pick<ThemeState, "theme" | "colorTheme">;

/**
 * The light/dark choice from any saved payload: v1 (`{ theme }`) and the
 * daisyUI names saved before it (`light-nord`, `dark-dim`). Anything else is
 * dark, as in v1.5.0.
 */
function migrateTheme(old: unknown): Theme {
  return old === "light-nord" || old === "light" ? "light" : "dark";
}

function readColorTheme(value: unknown): ColorThemeId {
  return isColorThemeId(value) ? value : DEFAULT_COLOR_THEME;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "dark",
      colorTheme: DEFAULT_COLOR_THEME,
      toggle: () =>
        set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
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
      // v0: daisyUI names; v1: `{ theme }`; v2 adds `colorTheme`.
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
          theme:
            saved?.theme === "light" || saved?.theme === "dark"
              ? saved.theme
              : current.theme,
          colorTheme: readColorTheme(saved?.colorTheme ?? current.colorTheme),
        };
      },
      version: 2,
    },
  ),
);

/** The variant on screen: a single-variant colour theme overrides the choice. */
export function resolvedVariantOf(
  state: Pick<ThemeState, "theme" | "colorTheme">,
): ThemeVariant {
  return resolveVariant(getColorTheme(state.colorTheme), state.theme);
}

/** The light/dark variant actually shown, for components that draw by it. */
export function useResolvedTheme(): ThemeVariant {
  return useThemeStore(resolvedVariantOf);
}
