import type React from "react";
import { useEffect } from "react";
import {
  applyThemeToRoot,
  getColorTheme,
  storeThemeSnapshot,
} from "@/lib/colorThemes";
import { resolvedVariantOf, useThemeStore } from "@/stores";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useThemeStore((s) => s.theme);
  const colorTheme = useThemeStore((s) => s.colorTheme);

  useEffect(() => {
    const root = document.documentElement;
    const palette = getColorTheme(colorTheme);
    const variant = resolvedVariantOf({ theme, colorTheme });
    applyThemeToRoot(root, palette, variant);
    root.style.colorScheme = variant;
    try {
      storeThemeSnapshot(localStorage, palette);
    } catch {
      // Storage unavailable: the start-up script falls back to Valeon.
    }
  }, [theme, colorTheme]);

  return <>{children}</>;
}
