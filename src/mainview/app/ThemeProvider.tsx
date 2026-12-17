import type React from "react";
import { useEffect } from "react";
import {
  applyThemeToRoot,
  getColorTheme,
  storeThemeSnapshot,
  windowThemeFor,
} from "@/lib/colorThemes";
import { rpcCall } from "@/lib/rpc-client";
import { resolvedVariantOf, usePrefersDark, useThemeStore } from "@/stores";

/**
 * Applies the chosen mode and colour theme to `<html>`, following the OS
 * live when the mode is System, saves the snapshot the start-up script in
 * index.html paints before React mounts, and sets the native window theme.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useThemeStore((s) => s.theme);
  const colorTheme = useThemeStore((s) => s.colorTheme);
  const prefersDark = usePrefersDark();

  useEffect(() => {
    const root = document.documentElement;
    const palette = getColorTheme(colorTheme);
    const variant = resolvedVariantOf({ theme, colorTheme }, prefersDark);
    applyThemeToRoot(root, palette, variant);
    root.style.colorScheme = variant;
    try {
      storeThemeSnapshot(localStorage, palette);
    } catch {
      // Storage unavailable: the start-up script falls back to Valeon.
    }
  }, [theme, colorTheme, prefersDark]);

  // The native window (title bar on macOS and Windows) follows the mode, or
  // the colour theme's only variant, as FleetDeck's useTheme does.
  useEffect(() => {
    const mode = windowThemeFor(getColorTheme(colorTheme), theme);
    rpcCall("window:set-theme", { mode }).catch(() => {
      // Best-effort: the webview is themed either way.
    });
  }, [theme, colorTheme]);

  return <>{children}</>;
}
