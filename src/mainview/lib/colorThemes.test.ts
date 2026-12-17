import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { UPGRADE_SIGNAL_KEYS } from "@/stores/useThemeStore";
import {
  applyThemeToRoot,
  COLOR_THEME_IDS,
  COLOR_THEMES,
  type ColorTheme,
  type ColorThemeId,
  contrastRatio,
  cssVarsFor,
  cycleThemeItem,
  DEFAULT_COLOR_THEME,
  getColorTheme,
  hexToHsl,
  hslToHex,
  hslToRgb,
  isColorThemeId,
  isHslTriplet,
  isSingleVariant,
  onlyVariantNote,
  particleColour,
  resolveVariant,
  SELECTED_FILL_BARS,
  SNAPSHOT_KEY,
  storeThemeSnapshot,
  THEME_STORE_KEY,
  THEME_TOKENS,
  type ThemePalette,
  type ThemeToken,
  themeSnapshot,
  windowThemeFor,
} from "./colorThemes";

describe("colour theme registry", () => {
  it("has exactly one entry per id, in the contract's order", () => {
    expect(COLOR_THEMES.map((theme) => theme.id)).toEqual([...COLOR_THEME_IDS]);
  });

  it("defaults to Valeon, which carries no palette overrides", () => {
    expect(DEFAULT_COLOR_THEME).toBe("valeon");
    const valeon = COLOR_THEMES.find((theme) => theme.id === "valeon");
    expect(valeon?.variants).toEqual({});
  });
});

function palette(background: string, overrides: Partial<ThemePalette> = {}) {
  const entries = THEME_TOKENS.map((token) => [token, "0 0% 50%"]);
  return {
    ...Object.fromEntries(entries),
    background,
    windowBackground: "#000000",
    particleRgb: "1, 2, 3",
    ...overrides,
  } as ThemePalette;
}

const LIGHT = palette("0 0% 100%", { windowBackground: "#FFFFFF" });
const DARK = palette("0 0% 0%", {
  windowBackground: "#000000",
  particleRgb: "9, 9, 9",
});

function theme(
  name: string,
  variants: ColorTheme["variants"],
  id: ColorThemeId = "nord",
): ColorTheme {
  return { id, name, source: "x", licence: "MIT", swatch: [], variants };
}

const BOTH = theme("Both", { light: LIGHT, dark: DARK }, "github");
const DARK_ONLY = theme("Nord", { dark: DARK }, "nord");
const LIGHT_ONLY = theme("Sunny", { light: LIGHT }, "solarized");
const VALEON = getColorTheme("valeon");

describe("resolveVariant", () => {
  it("follows the mode for two-variant themes and Valeon", () => {
    for (const t of [BOTH, VALEON]) {
      expect(resolveVariant(t, "dark", false)).toBe("dark");
      expect(resolveVariant(t, "light", true)).toBe("light");
      expect(resolveVariant(t, "system", true)).toBe("dark");
      expect(resolveVariant(t, "system", false)).toBe("light");
    }
  });

  it("uses the only variant whatever the mode", () => {
    for (const mode of ["system", "light", "dark"] as const) {
      for (const prefersDark of [true, false]) {
        expect(resolveVariant(DARK_ONLY, mode, prefersDark)).toBe("dark");
        expect(resolveVariant(LIGHT_ONLY, mode, prefersDark)).toBe("light");
      }
    }
  });

  it("leaves the theme it reads untouched", () => {
    const before = JSON.stringify(LIGHT_ONLY);
    expect(resolveVariant(LIGHT_ONLY, "dark", true)).toBe("light");
    expect(JSON.stringify(LIGHT_ONLY)).toBe(before);
  });
});

describe("single-variant themes", () => {
  it("isSingleVariant is true only with exactly one variant", () => {
    expect(isSingleVariant(DARK_ONLY)).toBe(true);
    expect(isSingleVariant(LIGHT_ONLY)).toBe(true);
    expect(isSingleVariant(BOTH)).toBe(false);
    expect(isSingleVariant(VALEON)).toBe(false);
  });

  it("onlyVariantNote names the theme and its one variant", () => {
    expect(onlyVariantNote(DARK_ONLY)).toBe("Nord has only a dark variant");
    expect(onlyVariantNote(LIGHT_ONLY)).toBe("Sunny has only a light variant");
    expect(onlyVariantNote(BOTH)).toBeNull();
    expect(onlyVariantNote(VALEON)).toBeNull();
  });

  it("windowThemeFor passes the mode through unless there is one variant", () => {
    for (const mode of ["system", "light", "dark"] as const) {
      expect(windowThemeFor(BOTH, mode)).toBe(mode);
      expect(windowThemeFor(VALEON, mode)).toBe(mode);
      expect(windowThemeFor(DARK_ONLY, mode)).toBe("dark");
      expect(windowThemeFor(LIGHT_ONLY, mode)).toBe("light");
    }
  });
});

describe("cssVarsFor", () => {
  it("sets every palette token and the particle colour", () => {
    const vars = cssVarsFor(BOTH, "dark");
    expect(Object.keys(vars)).toHaveLength(THEME_TOKENS.length + 1);
    for (const token of THEME_TOKENS) {
      expect(vars[`--${token}`]).toBe(DARK[token]);
    }
    expect(vars["--particle-rgb"]).toBe("9, 9, 9");
    expect(vars["--windowBackground"]).toBeUndefined();
  });

  it("is empty for Valeon and for a variant the theme lacks", () => {
    expect(cssVarsFor(VALEON, "dark")).toEqual({});
    expect(cssVarsFor(VALEON, "light")).toEqual({});
    expect(cssVarsFor(DARK_ONLY, "light")).toEqual({});
  });
});

describe("themeSnapshot", () => {
  it("is null for Valeon", () => {
    expect(themeSnapshot(VALEON)).toBeNull();
  });

  it("stores every variant the theme has, with its background and vars", () => {
    const raw = themeSnapshot(BOTH);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw ?? "");
    expect(parsed).toEqual({
      id: "github",
      variants: {
        light: { background: "#FFFFFF", vars: cssVarsFor(BOTH, "light") },
        dark: { background: "#000000", vars: cssVarsFor(BOTH, "dark") },
      },
    });
    const single = JSON.parse(themeSnapshot(DARK_ONLY) ?? "");
    expect(Object.keys(single.variants)).toEqual(["dark"]);
  });
});

describe("isColorThemeId", () => {
  it("accepts every known id", () => {
    for (const id of COLOR_THEME_IDS) {
      expect(isColorThemeId(id)).toBe(true);
    }
  });

  it("rejects missing or unknown values", () => {
    for (const value of [null, undefined, "", "monokai", "toString", 1]) {
      expect(isColorThemeId(value)).toBe(false);
    }
  });
});

describe("colour maths", () => {
  it("converts HSL triplets to RGB and hex", () => {
    expect(hslToRgb("0 0% 100%")).toEqual([255, 255, 255]);
    expect(hslToRgb("0 0% 0%")).toEqual([0, 0, 0]);
    expect(hslToRgb("0 100% 50%")).toEqual([255, 0, 0]);
    expect(hslToRgb("120 100% 25%")).toEqual([0, 128, 0]);
    expect(hslToHex("145 12% 10%")).toBe("#161D19");
  });

  it("converts hex to an HSL triplet that round-trips", () => {
    for (const hex of ["#282A36", "#2E3440", "#FDF6E3", "#1E1E2E", "#FFFFFF"]) {
      expect(hslToHex(hexToHsl(hex))).toBe(hex);
    }
  });

  it("computes WCAG contrast ratios", () => {
    expect(contrastRatio("0 0% 0%", "0 0% 100%")).toBeCloseTo(21, 5);
    expect(contrastRatio("0 0% 100%", "0 0% 100%")).toBeCloseTo(1, 5);
    // Symmetric
    expect(contrastRatio("0 0% 100%", "0 0% 0%")).toBeCloseTo(21, 5);
    // Valeon light muted text on background (plan audit: 3.86:1)
    expect(contrastRatio("145 15% 45%", "145 30% 96%")).toBeCloseTo(3.86, 2);
  });

  it("composites alpha over the base colour", () => {
    // 50% black over white is mid grey (#808080 within rounding).
    const ratio = contrastRatio("0 0% 0% / 0.5", "0 0% 100%");
    expect(ratio).toBeCloseTo(contrastRatio("0 0% 50%", "0 0% 100%"), 1);
    // A translucent surface is composited over the given base first.
    expect(contrastRatio("0 0% 100%", "0 0% 0% / 0", "0 0% 100%")).toBeCloseTo(
      1,
      5,
    );
  });
});

describe("theme palettes", () => {
  const themed = COLOR_THEMES.filter((t) => t.id !== "valeon");

  it("ships the variants each upstream project ships, and no others", () => {
    const shipped = Object.fromEntries(
      themed.map((t) => [t.id, Object.keys(t.variants).sort()]),
    );
    expect(shipped).toEqual({
      dracula: ["dark", "light"],
      nord: ["dark"],
      gruvbox: ["dark", "light"],
      "one-dark-pro": ["dark"],
      github: ["dark", "light"],
      solarized: ["dark", "light"],
      ayu: ["dark", "light"],
      catppuccin: ["dark", "light"],
      everforest: ["dark", "light"],
    });
  });

  it("records a source, licence and swatch for every theme", () => {
    for (const t of COLOR_THEMES) {
      expect(t.source, t.id).not.toBe("");
      expect(t.licence, t.id).not.toBe("");
      expect(t.swatch.length, t.id).toBeGreaterThanOrEqual(2);
      expect(t.swatch.length, t.id).toBeLessThanOrEqual(3);
      for (const hex of t.swatch) expect(hex, t.id).toMatch(/^#[\dA-F]{6}$/);
    }
  });

  const cases = themed.flatMap((t) =>
    (["light", "dark"] as const).flatMap((variant) => {
      const p = t.variants[variant];
      return p ? [{ name: `${t.name} ${variant}`, variant, p }] : [];
    }),
  );

  it.each(
    cases,
  )("$name makes the selected-item fill stand out as much as Valeon's", ({
    variant,
    p,
  }) => {
    const bars = SELECTED_FILL_BARS[variant];
    for (const [surface, bar] of [
      ["sidebar", bars.sidebar],
      ["card", bars.card],
      ["popover", bars.card],
      ["background", bars.background],
    ] as const) {
      expect(
        contrastRatio(p["sidebar-accent"], p[surface]),
        `fill on ${surface}`,
      ).toBeGreaterThanOrEqual(bar);
    }
  });

  it.each(cases)("$name keeps muted text distinct from body text (1.25:1)", ({
    p,
  }) => {
    // Valeon: 1.84 in dark. Muted text that nears body text loses the
    // hierarchy the muted colour exists for.
    expect(
      contrastRatio(p["muted-foreground"], p.foreground),
    ).toBeGreaterThanOrEqual(1.25);
  });

  it.each(cases)("$name sets every token, well-formed", ({ p }) => {
    for (const token of THEME_TOKENS) {
      expect(isHslTriplet(p[token]), `${token}: ${p[token]}`).toBe(true);
    }
    expect(p.particleRgb).toMatch(/^\d{1,3}, \d{1,3}, \d{1,3}$/);
  });

  it.each(cases)("$name paints the window in its background colour", ({
    p,
  }) => {
    expect(p.windowBackground).toMatch(/^#[\dA-F]{6}$/);
    expect(p.windowBackground).toBe(hslToHex(p.background));
  });

  it.each(cases)("$name meets WCAG AA (4.5:1) for text", ({ variant, p }) => {
    const pairs: [string, string, string][] = [];
    for (const surface of ["background", "card"] as const) {
      for (const text of [
        "foreground",
        "muted-foreground",
        "status-running",
        "status-pending",
        // Error text and the stopped/error status words.
        "destructive",
      ] as const) {
        pairs.push([text, surface, `${text} on ${surface}`]);
      }
    }
    // Brand text: selected tabs and link buttons (--uui-text-brand-secondary),
    // their hover, and the brand tab pill on the selected-item fill.
    for (const surface of ["background", "card", "sidebar-accent"] as const) {
      pairs.push(["primary", surface, `brand text on ${surface}`]);
    }
    for (const surface of ["background", "card"] as const) {
      pairs.push([
        "brand-text-hover",
        surface,
        `brand text hover on ${surface}`,
      ]);
    }
    // Brand badge text (--uui-util-brand-700) on --uui-util-brand-50.
    pairs.push([
      variant === "light" ? "primary" : "sidebar-accent-foreground",
      "sidebar-accent",
      "brand badge text",
    ]);
    pairs.push(["primary-foreground", "primary", "text on the brand fill"]);
    pairs.push([
      "primary-foreground",
      "brand-solid-hover",
      "text on the hovered brand fill",
    ]);
    pairs.push([
      "destructive-foreground",
      "destructive",
      "text on destructive",
    ]);
    pairs.push(["sidebar-foreground", "sidebar", "sidebar text"]);
    pairs.push([
      "sidebar-accent-foreground",
      "sidebar-accent",
      "selected sidebar item",
    ]);
    const failures = pairs
      .map(([fg, bg, label]) => ({
        label,
        ratio: contrastRatio(
          p[fg as ThemeToken],
          p[bg as ThemeToken],
          p.background,
        ),
      }))
      .filter(({ ratio }) => ratio < 4.5)
      .map(({ label, ratio }) => `${label}: ${ratio.toFixed(2)}`);
    // Non-text (3:1): the brand badge's close icon (--uui-util-brand-500) on
    // its hover fill (--uui-util-brand-100).
    const icon = contrastRatio(p.primary, p["util-brand-100"], p.background);
    if (icon < 3)
      failures.push(`brand badge icon on hover: ${icon.toFixed(2)}`);
    // Tooltips: a literal white title on --foreground (light) or --sidebar
    // (dark), with the supporting text in --tooltip-supporting.
    const tooltip = variant === "dark" ? p.sidebar : p.foreground;
    for (const [fg, label] of [
      ["0 0% 100%", "tooltip title"],
      [p["tooltip-supporting"], "tooltip supporting text"],
    ] as const) {
      const ratio = contrastRatio(fg, tooltip);
      if (ratio < 4.5) failures.push(`${label}: ${ratio.toFixed(2)}`);
    }
    expect(failures).toEqual([]);
  });
});

/** A stand-in for `document.documentElement`, enough for applyThemeToRoot. */
function fakeRoot(initial: Record<string, string> = {}) {
  const props = new Map(Object.entries(initial));
  const classes = new Set<string>();
  return {
    props,
    classes,
    classList: {
      toggle(name: string, force: boolean) {
        if (force) classes.add(name);
        else classes.delete(name);
        return force;
      },
    },
    style: {
      backgroundColor: "",
      get length() {
        return props.size;
      },
      item(i: number) {
        return [...props.keys()][i] ?? "";
      },
      setProperty(name: string, value: string) {
        props.set(name, value);
      },
      removeProperty(name: string) {
        props.delete(name);
        return "";
      },
    },
  };
}

describe("applyThemeToRoot", () => {
  const nord = getColorTheme("nord");
  const github = getColorTheme("github");

  it("sets the variant's classes, variables and background", () => {
    const root = fakeRoot();
    applyThemeToRoot(root, github, "dark");
    expect([...root.classes].sort()).toEqual(["dark", "dark-mode"]);
    expect(Object.fromEntries(root.props)).toEqual(cssVarsFor(github, "dark"));
    expect(root.style.backgroundColor).toBe(
      github.variants.dark?.windowBackground,
    );
    applyThemeToRoot(root, github, "light");
    expect([...root.classes]).toEqual([]);
    expect(Object.fromEntries(root.props)).toEqual(cssVarsFor(github, "light"));
  });

  it("clears every inline custom property, including the start-up script's, for Valeon", () => {
    const root = fakeRoot({ "--background": "1 1% 1%", "--stale": "x" });
    applyThemeToRoot(root, nord, "dark");
    expect(root.props.has("--stale")).toBe(false);
    applyThemeToRoot(root, getColorTheme("valeon"), "dark");
    expect(root.props.size).toBe(0);
    expect(root.style.backgroundColor).toBe("#161D19");
    applyThemeToRoot(root, getColorTheme("valeon"), "light");
    expect(root.style.backgroundColor).toBe("#F2F8F4");
    expect([...root.classes]).toEqual([]);
  });
});

describe("particleColour", () => {
  it("uses the theme's colour when set, else Valeon's", () => {
    expect(particleColour(" 136, 192, 208 ", true)).toBe("136, 192, 208");
    expect(particleColour("", true)).toBe("216, 185, 90");
    expect(particleColour("", false)).toBe("54, 99, 70");
    expect(particleColour("nonsense", false)).toBe("54, 99, 70");
  });
});

/** A stand-in for localStorage that records every write. */
function recordingStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    items,
    writes,
    setItem(key: string, value: string) {
      writes.push(`set ${key}`);
      items.set(key, value);
    },
    removeItem(key: string) {
      writes.push(`remove ${key}`);
      items.delete(key);
    },
  };
}

describe("theme storage", () => {
  it("saves the start-up snapshot for a theme, and clears it for Valeon", () => {
    const store = '{"state":{"theme":"dark","colorTheme":"nord"},"version":2}';
    const storage = recordingStorage({ [THEME_STORE_KEY]: store });
    storeThemeSnapshot(storage, getColorTheme("nord"));
    expect(storage.items.get(SNAPSHOT_KEY)).toBe(
      themeSnapshot(getColorTheme("nord")),
    );
    storeThemeSnapshot(storage, getColorTheme("valeon"));
    expect(storage.items.has(SNAPSHOT_KEY)).toBe(false);
    expect(storage.writes).toEqual([
      `set ${SNAPSHOT_KEY}`,
      `remove ${SNAPSHOT_KEY}`,
    ]);
    expect(storage.items.get(THEME_STORE_KEY)).toBe(store);
  });

  it("uses the keys the start-up script reads", () => {
    const html = readFileSync(
      path.resolve(process.cwd(), "index.html"),
      "utf8",
    );
    const read = [...html.matchAll(/localStorage\.getItem\("([^"]+)"\)/g)].map(
      (m) => m[1],
    );
    expect(read).toContain(THEME_STORE_KEY);
    expect(read).toContain(SNAPSHOT_KEY);
    for (const key of UPGRADE_SIGNAL_KEYS) expect(read).toContain(key);
  });
});

describe("cycleThemeItem", () => {
  it("cycles System → Light → Dark and shows the mode", () => {
    for (const id of ["valeon", "github"] as const) {
      const theme = getColorTheme(id);
      expect(cycleThemeItem("system", theme)).toEqual({
        disabled: false,
        addon: "system",
        next: "light",
      });
      expect(cycleThemeItem("light", theme).next).toBe("dark");
      expect(cycleThemeItem("dark", theme).next).toBe("system");
    }
  });

  it("is disabled with a short addon for a single-variant theme", () => {
    expect(cycleThemeItem("light", getColorTheme("nord"))).toEqual({
      disabled: true,
      addon: "dark only",
      next: "light",
    });
    expect(cycleThemeItem("dark", LIGHT_ONLY)).toEqual({
      disabled: true,
      addon: "light only",
      next: "dark",
    });
  });
});
