import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  COLOR_THEMES,
  type ColorTheme,
  cssVarsFor,
  hslToHex,
  resolveVariant,
  SNAPSHOT_KEY,
  storeThemeSnapshot,
  THEME_STORE_KEY,
  type ThemeMode,
  themeSnapshot,
  VALEON_WINDOW_BACKGROUND,
} from "./colorThemes";

/**
 * Runs the inline start-up script from index.html against a fake document,
 * and checks it applies the same variant `resolveVariant` would, before
 * React (and ThemeProvider) mounts. The script reads the theme store's
 * zustand JSON under `object0-theme` and the snapshot ThemeProvider saves.
 */

const HTML = readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
const SCRIPT = (() => {
  const match = HTML.match(/<script>([\s\S]*?)<\/script>/);
  if (!match?.[1]) throw new Error("No inline start-up script in index.html");
  return match[1];
})();

function run(storage: Record<string, string>, prefersDark = true) {
  const classes = new Set<string>();
  const props = new Map<string, string>();
  const root = {
    classList: {
      toggle: (name: string, force: boolean) =>
        force ? classes.add(name) : classes.delete(name),
    },
    style: {
      backgroundColor: "",
      colorScheme: "",
      setProperty: (name: string, value: string) => props.set(name, value),
    },
  };
  const localStorage = {
    getItem: (key: string) => storage[key] ?? null,
  };
  const window = {
    matchMedia: () => ({ matches: prefersDark }),
  };
  new Function("document", "localStorage", "window", SCRIPT)(
    { documentElement: root },
    localStorage,
    window,
  );
  return {
    dark: classes.has("dark") && classes.has("dark-mode"),
    classes: [...classes].sort(),
    vars: Object.fromEntries(props),
    background: root.style.backgroundColor,
    colorScheme: root.style.colorScheme,
  };
}

const store = (state: Record<string, unknown>, version: number) =>
  JSON.stringify({ state, version });

const valeon = (dark: boolean) => ({
  dark,
  classes: dark ? ["dark", "dark-mode"] : [],
  vars: {},
  background: VALEON_WINDOW_BACKGROUND[dark ? "dark" : "light"],
  colorScheme: dark ? "dark" : "light",
});

describe("index.html start-up script", () => {
  it("follows the OS with nothing saved, as the store starts on System", () => {
    expect(run({}, true)).toEqual(valeon(true));
    expect(run({}, false)).toEqual(valeon(false));
  });

  it("paints Dark for an upgrader with no saved theme, whatever the OS", () => {
    for (const key of ["object0-ui", "object0-share-history", "object0-tabs"]) {
      for (const prefersDark of [true, false]) {
        expect(run({ [key]: "{}" }, prefersDark), key).toEqual(valeon(true));
      }
    }
  });

  it("keeps a saved light or dark choice for an upgrader", () => {
    const others = { "object0-ui": "{}", "object0-tabs": "{}" };
    expect(
      run({ ...others, [THEME_STORE_KEY]: store({ theme: "light" }, 1) }, true),
    ).toEqual(valeon(false));
    expect(
      run({ ...others, [THEME_STORE_KEY]: store({ theme: "dark" }, 3) }, false),
    ).toEqual(valeon(true));
  });

  it("follows the OS for a saved System choice", () => {
    const saved = {
      [THEME_STORE_KEY]: store({ theme: "system", colorTheme: "valeon" }, 3),
    };
    expect(run(saved, true)).toEqual(valeon(true));
    expect(run(saved, false)).toEqual(valeon(false));
  });

  it("reads a v1.5.0 (v1) choice whatever the OS prefers", () => {
    for (const prefersDark of [true, false]) {
      expect(
        run({ [THEME_STORE_KEY]: store({ theme: "light" }, 1) }, prefersDark),
      ).toEqual(valeon(false));
      expect(
        run({ [THEME_STORE_KEY]: store({ theme: "dark" }, 1) }, prefersDark),
      ).toEqual(valeon(true));
    }
  });

  it("reads an unknown pre-v3 name as dark, as the store's migrate does", () => {
    expect(
      run({ [THEME_STORE_KEY]: store({ theme: "cupcake" }, 0) }, false),
    ).toEqual(valeon(true));
  });

  it("follows the OS for an unknown v3 name, as the store's merge does", () => {
    expect(
      run({ [THEME_STORE_KEY]: store({ theme: "cupcake" }, 3) }, false),
    ).toEqual(valeon(false));
  });

  it("reads the legacy daisyUI names as the store's migrate does", () => {
    expect(
      run({ [THEME_STORE_KEY]: store({ theme: "light-nord" }, 0) }, true),
    ).toEqual(valeon(false));
    expect(
      run({ [THEME_STORE_KEY]: store({ theme: "dark-dim" }, 0) }, false),
    ).toEqual(valeon(true));
  });

  it("paints Valeon's window backgrounds, the stylesheet's --background", () => {
    const css = readFileSync(
      path.resolve(process.cwd(), "src/mainview/styles/uui-theme.css"),
      "utf8",
    );
    const background = (selector: RegExp) => {
      const start = css.search(selector);
      const body = css.slice(css.indexOf("{", start), css.indexOf("}", start));
      const value = body.match(/--background:\s*([^;]+);/)?.[1] ?? "";
      return hslToHex(value.trim());
    };
    expect(VALEON_WINDOW_BACKGROUND).toEqual({
      light: background(/:root\s*\{/),
      dark: background(/\.dark,\s*\.dark-mode\s*\{/),
    });
  });

  const themed = COLOR_THEMES.filter((t) => t.id !== "valeon");
  it.each(themed)("applies $name the way resolveVariant does", (theme) => {
    const snapshot = themeSnapshot(theme as ColorTheme) ?? "";
    for (const mode of ["system", "light", "dark"] as ThemeMode[]) {
      for (const prefersDark of [true, false]) {
        const result = run(
          {
            [THEME_STORE_KEY]: store({ theme: mode, colorTheme: theme.id }, 3),
            [SNAPSHOT_KEY]: snapshot,
          },
          prefersDark,
        );
        const variant = resolveVariant(theme, mode, prefersDark);
        expect(result.dark, `${mode} ${prefersDark}`).toBe(variant === "dark");
        expect(result.vars).toEqual(cssVarsFor(theme, variant));
        expect(result.background).toBe(
          theme.variants[variant]?.windowBackground,
        );
      }
    }
  });

  it("ignores a snapshot left by another theme, or one that doesn't parse", () => {
    const nord = themeSnapshot(
      COLOR_THEMES.find((t) => t.id === "nord") as ColorTheme,
    ) as string;
    for (const storage of [
      {
        [THEME_STORE_KEY]: store({ theme: "light", colorTheme: "valeon" }, 2),
        [SNAPSHOT_KEY]: nord,
      },
      { [THEME_STORE_KEY]: store({ theme: "light" }, 1), [SNAPSHOT_KEY]: nord },
      {
        [THEME_STORE_KEY]: store({ theme: "light", colorTheme: "nord" }, 2),
        [SNAPSHOT_KEY]: "{nope",
      },
    ]) {
      expect(run(storage, true)).toEqual(valeon(false));
    }
  });

  it("follows the OS when the store JSON doesn't parse, as the store does", () => {
    expect(run({ [THEME_STORE_KEY]: "{nope" }, true)).toEqual(valeon(true));
    expect(run({ [THEME_STORE_KEY]: "{nope" }, false)).toEqual(valeon(false));
  });

  it("reads what the theme store and ThemeProvider actually save", async () => {
    for (const theme of COLOR_THEMES) {
      for (const mode of ["system", "light", "dark"] as ThemeMode[]) {
        vi.resetModules();
        localStorage.clear();
        const { useThemeStore } = await import("@/stores/useThemeStore");
        useThemeStore.getState().setTheme(mode);
        useThemeStore.getState().setColorTheme(theme.id);
        storeThemeSnapshot(localStorage, theme);

        const storage: Record<string, string> = {};
        for (const key of [THEME_STORE_KEY, SNAPSHOT_KEY]) {
          const value = localStorage.getItem(key);
          if (value !== null) storage[key] = value;
        }
        const variant = resolveVariant(theme, mode, false);
        const result = run(storage, false);
        expect(result.dark, `${theme.id} ${mode}`).toBe(variant === "dark");
        expect(result.vars).toEqual(cssVarsFor(theme, variant));
      }
    }
  });
});
