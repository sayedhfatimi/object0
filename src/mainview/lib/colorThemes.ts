/**
 * Colour themes: popular editor palettes mapped onto the base colour
 * variables `src/mainview/styles/uui-theme.css` reads. Valeon is the default
 * and has no palette: selecting it means "the stylesheet as is".
 *
 * Relicensed MIT from FleetDeck by its author.
 */

export const COLOR_THEME_IDS = [
  "valeon",
  "dracula",
  "nord",
  "gruvbox",
  "one-dark-pro",
  "github",
  "solarized",
  "ayu",
  "catppuccin",
  "everforest",
] as const;

export type ColorThemeId = (typeof COLOR_THEME_IDS)[number];

export const DEFAULT_COLOR_THEME: ColorThemeId = "valeon";

export type ThemeVariant = "light" | "dark";

/**
 * Every base colour variable a palette sets, without the leading `--`.
 * `themeCss.test.ts` checks this list against the variables the
 * stylesheet declares, so a new CSS variable without a palette entry fails.
 */
export const THEME_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "destructive-foreground",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "status-running",
  "status-pending",
  "brand-solid-hover",
  "destructive-solid-hover",
  "brand-text-hover",
  "destructive-text-hover",
  "tooltip-supporting",
  "util-brand-100",
  "util-brand-200",
  "placeholder",
] as const;

export type ThemeToken = (typeof THEME_TOKENS)[number];

/**
 * One variant of a theme. Token values are space-separated HSL triplets, as
 * the stylesheet uses them (`"145 30% 96%"`, alpha allowed as
 * `"45 62% 60% / 0.32"`).
 */
export type ThemePalette = Record<ThemeToken, string> & {
  /** Hex colour of `--background`, painted on `<html>` and the window. */
  windowBackground: string;
  /** Particle colour as `"r, g, b"`. */
  particleRgb: string;
};

export interface ColorTheme {
  id: ColorThemeId;
  name: string;
  /** Upstream project the palette was read from. */
  source: string;
  licence: string;
  /** 2–3 hex colours drawn in the dropdown. */
  swatch: readonly string[];
  variants: Partial<Record<ThemeVariant, ThemePalette>>;
}

const VALEON: ColorTheme = {
  id: "valeon",
  name: "Valeon",
  // The Valeon palette (@valeon-org/ui 0.3.5), kept in the stylesheet.
  source: "src/mainview/styles/uui-theme.css",
  licence: "MIT (part of object0)",
  // Forest, gold and cream (uui-theme.css header comment).
  swatch: ["#0B2315", "#D8B95A", "#FAF7F0"],
  variants: {},
};

/**
 * The colours a palette is built from. Hex values are read verbatim from the
 * theme's upstream project; an HSL triplet marks a value changed for WCAG AA
 * (lightness only, upstream hue kept), with the upstream value noted beside it.
 */
interface PaletteRoles {
  background: string;
  /** Raised surface: cards, popovers, menus. */
  card: string;
  foreground: string;
  /** Hover and selected surfaces. */
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  /** The theme's signature accent: FleetDeck's brand colour. */
  primary: string;
  primaryForeground: string;
  destructive: string;
  destructiveForeground: string;
  sidebar: string;
  /**
   * Selected-item fill (selected nav item, focused menu, select and palette
   * rows; the sandbox, update and onboarding bars). Defaults to the weakest
   * tint of `primary` on `sidebar` that stands out from the sidebar, cards,
   * popovers and page background by `SELECTED_FILL_BARS`.
   */
  sidebarAccent?: string;
  /** Selected-item text; defaults to `foreground` in light (as Valeon), `primary` in dark. */
  sidebarAccentForeground?: string;
  /** Placeholder text in text boxes; defaults to `mutedForeground`. */
  placeholder?: string;
  charts: readonly [string, string, string, string, string];
  /** FleetDeck's status hues; only lightness may differ per variant. */
  statusRunning: string;
  statusPending: string;
}

/** Hex or HSL triplet → HSL triplet. */
function toHsl(value: string): string {
  return value.startsWith("#") ? hexToHsl(value) : value;
}

function shiftLightness(value: string, delta: number): string {
  const [h, s, l] = toHsl(value).split(/\s+/);
  const next = Math.min(100, Math.max(0, Number.parseFloat(l ?? "0") + delta));
  return `${h} ${s} ${Math.round(next * 10) / 10}%`;
}

/** `amount` of `b` mixed into `a`, in sRGB. */
function mix(a: string, b: string, amount: number): string {
  const ra = hslToRgb(toHsl(a));
  const rb = hslToRgb(toHsl(b));
  const rgb = ra.map((c, i) => Math.round(c + ((rb[i] ?? 0) - c) * amount));
  return hexToHsl(
    `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`,
  );
}

/**
 * Maps a theme's colours onto every token the stylesheet reads. Hover
 * shades and tints, which editor palettes don't define, are derived the way
 * Valeon's are: a lightness step from the base colour, or a mix of two
 * upstream colours.
 */
function buildPalette(
  variant: ThemeVariant,
  roles: PaletteRoles,
): ThemePalette {
  const dark = variant === "dark";
  const c = Object.fromEntries(
    Object.entries(roles).map(([key, value]) => [
      key,
      typeof value === "string" ? toHsl(value) : value,
    ]),
  ) as Omit<PaletteRoles, "charts">;
  const charts = roles.charts.map(toHsl);
  return {
    background: c.background,
    foreground: c.foreground,
    card: c.card,
    "card-foreground": c.foreground,
    popover: c.card,
    "popover-foreground": c.foreground,
    primary: c.primary,
    "primary-foreground": c.primaryForeground,
    secondary: c.secondary,
    "secondary-foreground": c.secondaryForeground,
    muted: c.muted,
    "muted-foreground": c.mutedForeground,
    accent: c.primary,
    "accent-foreground": c.primaryForeground,
    destructive: c.destructive,
    "destructive-foreground": c.destructiveForeground,
    border: c.border,
    input: c.border,
    ring: c.primary,
    "chart-1": charts[0] ?? c.primary,
    "chart-2": charts[1] ?? c.primary,
    "chart-3": charts[2] ?? c.primary,
    "chart-4": charts[3] ?? c.primary,
    "chart-5": charts[4] ?? c.primary,
    sidebar: c.sidebar,
    "sidebar-foreground": c.foreground,
    "sidebar-accent": c.sidebarAccent ?? selectedFill(variant, c),
    "sidebar-accent-foreground":
      c.sidebarAccentForeground ?? (dark ? c.primary : c.foreground),
    "sidebar-border": c.border,
    "status-running": c.statusRunning,
    "status-pending": c.statusPending,
    "brand-solid-hover": shiftLightness(c.primary, dark ? 6 : -6),
    "destructive-solid-hover": shiftLightness(c.destructive, dark ? 6 : -6),
    "brand-text-hover": shiftLightness(c.primary, dark ? 10 : -8),
    "destructive-text-hover": shiftLightness(c.destructive, dark ? 10 : -9),
    "tooltip-supporting": dark ? c.foreground : c.background,
    "util-brand-100": mix(c.background, c.primary, dark ? 0.22 : 0.18),
    "util-brand-200": dark
      ? `${c.primary} / 0.32`
      : mix(c.background, c.primary, 0.35),
    placeholder: c.placeholder ?? c.mutedForeground,
    windowBackground: hslToHex(c.background),
    particleRgb: hslToRgb(c.primary).join(", "),
  };
}

/**
 * How far the selected-item fill (`--sidebar-accent`) must stand out, as a
 * contrast ratio, on each surface it sits on: the sidebar (selected nav
 * item), cards and popovers (focused menu, select and palette rows) and the
 * page background (sandbox, update and onboarding bars).
 *
 * Dark: Valeon dark's own ratio on each surface. Light: Valeon light's
 * smallest ratio across them (on the sidebar), for every surface; matching
 * Valeon light surface by surface would push brand text on the fill below
 * 4.5:1. `themeCss.test.ts` checks these against uui-theme.css.
 */
export const SELECTED_FILL_BARS: Record<
  ThemeVariant,
  Record<"sidebar" | "card" | "background", number>
> = {
  light: { sidebar: 1.1183, card: 1.1183, background: 1.1183 },
  dark: { sidebar: 1.2092, card: 1.0509, background: 1.1487 },
};

/** The weakest tint of primary on the sidebar that meets the bars above. */
function selectedFill(
  variant: ThemeVariant,
  c: { sidebar: string; card: string; background: string; primary: string },
): string {
  const bars = SELECTED_FILL_BARS[variant];
  let fill = c.sidebar;
  for (let step = 8; step <= 60; step++) {
    fill = mix(c.sidebar, c.primary, step / 100);
    if (
      contrastRatio(fill, c.sidebar) >= bars.sidebar &&
      contrastRatio(fill, c.card) >= bars.card &&
      contrastRatio(fill, c.background) >= bars.background
    ) {
      return fill;
    }
  }
  return fill;
}

/** FleetDeck's CVD-tested status colours (uui-theme.css), the starting point. */
const STATUS_LIGHT = {
  statusRunning: "123 46% 34%",
  statusPending: "200 53% 35%",
};
const STATUS_DARK = {
  statusRunning: "148 48% 55%",
  statusPending: "200 52% 59%",
};

/** The registry, one entry per id in `COLOR_THEME_IDS`, in that order. */
export const COLOR_THEMES: readonly ColorTheme[] = [
  VALEON,
  {
    id: "dracula",
    name: "Dracula",
    // The spec lists Dracula Classic (dark) and its "complementary light
    // theme", Alucard Classic.
    source: "https://draculatheme.com/spec",
    licence: "MIT",
    swatch: ["#282A36", "#BD93F9", "#FF79C6"],
    variants: {
      light: buildPalette("light", {
        background: "#FFFBEB",
        card: "#EFEDDC", // floating interactive elements
        foreground: "#1F1F1F",
        secondary: "#DEDCCF", // background light
        secondaryForeground: "#1F1F1F",
        muted: "#ECE9DF", // background lighter
        mutedForeground: "#6C664B", // comment
        border: "#CECCC0", // background dark
        primary: "#644AC9", // purple
        primaryForeground: "#FFFBEB",
        destructive: "6 65.7% 46%", // red #CB3A2A (L 48%): lightness only, for 4.5:1
        destructiveForeground: "#FFFBEB",
        sidebar: "#ECE9DF",
        charts: ["#644AC9", "#A3144D", "#036A96", "#14710A", "#A34D14"],
        ...STATUS_LIGHT,
        statusPending: "200 53% 34%", // FleetDeck 200 53% 35%: lightness only, for 4.5:1
        statusRunning: "123 46% 32%", // FleetDeck 123 46% 34%: lightness only, for 4.5:1
      }),
      dark: buildPalette("dark", {
        background: "#282A36",
        card: "#343746", // floating interactive elements
        foreground: "#F8F8F2",
        secondary: "#424450", // background lighter
        secondaryForeground: "#F8F8F2",
        muted: "#343746", // background light
        mutedForeground: "225.5 26.6% 73%", // comment #6272A4 (L 51.4%): lightness only, for 4.5:1
        border: "#44475A", // selection
        primary: "#BD93F9", // purple
        primaryForeground: "#282A36",
        destructive: "0 100% 73%", // red #FF5555 (L 66.7%): lightness only, for 4.5:1
        destructiveForeground: "#282A36",
        sidebar: "#21222C", // background dark
        charts: ["#BD93F9", "#FF79C6", "#8BE9FD", "#50FA7B", "#FFB86C"],
        ...STATUS_DARK,
        statusPending: "200 52% 70%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
        statusRunning: "148 48% 60%", // FleetDeck 148 48% 55%: lightness only, for 4.5:1
      }),
    },
  },
  {
    id: "nord",
    name: "Nord",
    // Nord ships one theme, dark (the official VS Code port's only theme is
    // "Nord", uiTheme vs-dark); Snow Storm colours are text colours there.
    source: "https://github.com/nordtheme/nord",
    licence: "MIT",
    swatch: ["#2E3440", "#88C0D0", "#ECEFF4"],
    variants: {
      dark: buildPalette("dark", {
        background: "#2E3440", // nord0
        card: "#3B4252", // nord1
        foreground: "#D8DEE9", // nord4
        secondary: "#434C5E", // nord2
        secondaryForeground: "#E5E9F0", // nord5
        muted: "#3B4252", // nord1
        mutedForeground: "220 16.5% 75%", // nord3 #4C566A (L 35.7%): lightness only, for 4.5:1
        border: "#434C5E", // nord2
        primary: "#88C0D0", // nord8
        primaryForeground: "#2E3440",
        destructive: "354.3 42.3% 74%", // nord11 #BF616A (L 56.5%): lightness only, for 4.5:1
        destructiveForeground: "#2E3440",
        sidebar: "#2E3440",
        charts: ["#88C0D0", "#A3BE8C", "#EBCB8B", "#B48EAD", "#D08770"],
        ...STATUS_DARK,
        statusRunning: "148 48% 70%", // FleetDeck 148 48% 55%: lightness only, for 4.5:1
        statusPending: "200 52% 77%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
      }),
    },
  },
  {
    id: "gruvbox",
    name: "Gruvbox",
    // colors/gruvbox.vim, contrast "medium" (bg0 = dark0 / light0).
    source: "https://github.com/morhetz/gruvbox",
    licence: "MIT/X11",
    swatch: ["#282828", "#FE8019", "#EBDBB2"],
    variants: {
      light: buildPalette("light", {
        background: "#FBF1C7", // light0
        card: "#F9F5D7", // light0_hard
        foreground: "#3C3836", // dark1 (fg1)
        secondary: "#EBDBB2", // light1
        secondaryForeground: "#504945", // dark2
        muted: "#F2E5BC", // light0_soft
        mutedForeground: "30 12.1% 42%", // gray #928374 (L 51.4%): lightness only, for 4.5:1
        border: "#D5C4A1", // light2
        primary: "19.2 96.6% 34%", // faded_orange #AF3A03 (L 34.9%): lightness only, for 4.5:1
        primaryForeground: "#FBF1C7",
        destructive: "#9D0006", // faded_red
        destructiveForeground: "#FBF1C7",
        sidebar: "#F2E5BC", // light0_soft
        charts: ["#AF3A03", "#79740E", "#076678", "#8F3F71", "#B57614"],
        ...STATUS_LIGHT,
        statusRunning: "123 46% 33%", // FleetDeck 123 46% 34%: lightness only, for 4.5:1
      }),
      dark: buildPalette("dark", {
        background: "#282828", // dark0
        card: "#3C3836", // dark1
        foreground: "#EBDBB2", // light1 (fg1)
        secondary: "#504945", // dark2
        secondaryForeground: "#D5C4A1", // light2
        muted: "#3C3836", // dark1
        mutedForeground: "30 12.1% 73%", // gray #928374 (L 51.4%): lightness only, for 4.5:1
        border: "#504945", // dark2
        primary: "#FE8019", // bright_orange
        primaryForeground: "#282828",
        destructive: "6.3 96.1% 71%", // bright_red #FB4934 (L 59.4%): lightness only, for 4.5:1
        destructiveForeground: "#282828",
        sidebar: "#1D2021", // dark0_hard
        charts: ["#FE8019", "#B8BB26", "#83A598", "#D3869B", "#FABD2F"],
        ...STATUS_DARK,
        statusRunning: "148 48% 61%", // FleetDeck 148 48% 55%: lightness only, for 4.5:1
        statusPending: "200 52% 70%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
      }),
    },
  },
  {
    id: "one-dark-pro",
    name: "One Dark Pro",
    // All five upstream flavours (One Dark Pro, Flat, Darker, Mix, Night
    // Flat) are dark; this is "One Dark Pro" (themes/OneDark-Pro.json).
    source: "https://github.com/Binaryify/OneDark-Pro",
    licence: "MIT",
    swatch: ["#282C34", "#61AFEF", "#C678DD"],
    variants: {
      dark: buildPalette("dark", {
        background: "#282C34", // editor.background
        card: "#21252B", // editorWidget.background
        foreground: "#ABB2BF", // editor.foreground
        secondary: "#2C313A", // list.hoverBackground
        secondaryForeground: "#ABB2BF",
        muted: "#2C313A",
        mutedForeground: "220 6.2% 63%", // comment #7F848E (L 52.7%): lightness only, for 4.5:1
        border: "#3E4452", // panel.border
        primary: "#61AFEF", // blue
        primaryForeground: "#282C34",
        destructive: "355.3 65.2% 66%", // red #E06C75 (L 65.1%): lightness only, for 4.5:1
        destructiveForeground: "#282C34",
        sidebar: "#21252B", // sideBar.background
        charts: ["#61AFEF", "#98C379", "#E5C07B", "#C678DD", "#56B6C2"],
        ...STATUS_DARK,
        statusPending: "200 52% 62%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
      }),
    },
  },
  {
    id: "github",
    name: "GitHub",
    // GitHub Light Default and GitHub Dark Default (themes/*-default.json).
    source: "https://github.com/primer/github-vscode-theme",
    licence: "MIT",
    swatch: ["#0D1117", "#4493F8", "#FFFFFF"],
    variants: {
      light: buildPalette("light", {
        background: "#FFFFFF", // editor.background
        card: "#FFFFFF", // editorWidget.background
        foreground: "#1F2328", // foreground
        secondary: "#E6EAEF", // button.secondaryBackground
        secondaryForeground: "#1F2328",
        muted: "#F6F8FA", // sideBar.background
        mutedForeground: "#59636E", // descriptionForeground
        border: "#D1D9E0", // panel.border
        primary: "212.4 92.1% 43%", // focusBorder, textLink.foreground #0969DA (L 44.5%): lightness only, for 4.5:1
        primaryForeground: "#FFFFFF",
        destructive: "#D1242F", // errorForeground
        destructiveForeground: "#FFFFFF",
        sidebar: "#F6F8FA", // sideBar.background
        charts: ["#0969DA", "#1F883D", "#8250DF", "#1B7C83", "#CF222E"],
        ...STATUS_LIGHT,
      }),
      dark: buildPalette("dark", {
        background: "#0D1117", // editor.background
        card: "#151B23", // checkbox.background
        foreground: "#F0F6FC", // foreground
        secondary: "#2A313C", // button.secondaryBackground
        secondaryForeground: "#F0F6FC",
        muted: "#151B23",
        mutedForeground: "213.8 7.8% 61%", // descriptionForeground #9198A1 (L 60%): lightness only, for 4.5:1
        border: "#3D444D", // panel.border
        primary: "#4493F8", // textLink.foreground
        primaryForeground: "#0D1117",
        destructive: "#F85149", // errorForeground
        destructiveForeground: "#0D1117",
        sidebar: "#010409", // sideBar.background
        charts: ["#4493F8", "#3FB950", "#BE8FFF", "#39C5CF", "#D29922"],
        ...STATUS_DARK,
      }),
    },
  },
  {
    id: "solarized",
    name: "Solarized",
    // README "The Values" and "Usage & Development": dark body text is
    // base0 on base03, light inverts to base00 on base3.
    source: "https://github.com/altercation/solarized",
    licence: "MIT",
    swatch: ["#002B36", "#268BD2", "#FDF6E3"],
    variants: {
      light: buildPalette("light", {
        background: "#FDF6E3", // base3
        card: "#FDF6E3", // base3
        foreground: "196 12.9% 28%", // base00 #657B83 (L 45.5%): lightness only, for 4.5:1
        secondary: "#EEE8D5", // base2
        secondaryForeground: "194.5 14.1% 36%", // base01 #586E75 (L 40.2%): lightness only, for 4.5:1
        muted: "#EEE8D5", // base2
        mutedForeground: "180 6.9% 42%", // base1 #93A1A1 (L 60.4%): lightness only, for 4.5:1
        border: mix("#EEE8D5", "#93A1A1", 0.3), // base2 toward base1
        primary: "204.8 69.4% 35%", // blue #268BD2 (L 48.6%): lightness only, for 4.5:1
        primaryForeground: "#FDF6E3",
        destructive: "1 71.2% 50%", // red #DC322F (L 52.4%): lightness only, for 4.5:1
        destructiveForeground: "#FDF6E3",
        sidebar: "#EEE8D5", // base2
        charts: ["#268BD2", "#859900", "#B58900", "#D33682", "#2AA198"],
        ...STATUS_LIGHT,
      }),
      dark: buildPalette("dark", {
        background: "#002B36", // base03
        card: "#073642", // base02
        foreground: "186.3 8.3% 74%", // base0 #839496 (L 55.1%): lightness only, for 4.5:1
        secondary: "#073642", // base02
        secondaryForeground: "180 6.9% 65%", // base1 #93A1A1 (L 60.4%): lightness only, for 4.5:1
        muted: "#073642", // base02
        mutedForeground: "194.5 14.1% 65%", // base01 #586E75 (L 40.2%): lightness only, for 4.5:1
        border: mix("#073642", "#586E75", 0.3), // base02 toward base01
        primary: "204.8 69.4% 65%", // blue #268BD2 (L 48.6%): lightness only, for 4.5:1
        primaryForeground: "#002B36",
        destructive: "1 71.2% 69%", // red #DC322F (L 52.4%): lightness only, for 4.5:1
        destructiveForeground: "#002B36",
        sidebar: "#073642", // base02
        charts: ["#268BD2", "#859900", "#B58900", "#D33682", "#2AA198"],
        ...STATUS_DARK,
        statusPending: "200 52% 65%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
      }),
    },
  },
  {
    id: "ayu",
    name: "Ayu",
    // Ayu Light and Ayu Dark (not Mirage), from the VS Code port built on
    // ayu-colors. Its translucent text colours are composited onto the
    // editor background here.
    source: "https://github.com/ayu-theme/vscode-ayu",
    licence: "MIT",
    swatch: ["#10141C", "#E6B450", "#FCFCFC"],
    variants: {
      light: buildPalette("light", {
        background: "#FCFCFC", // editor.background
        card: "#FAFAFA", // editorWidget.background
        foreground: "210 5.2% 32%", // editor.foreground #020a12a3 composited: #5C6166 (L 38%): lightness only, for 4.5:1
        secondary: "#E8EAED", // list.hoverBackground #6b7d8f24 on background
        secondaryForeground: "#5C6166",
        muted: "#F8F9FA", // sideBar.background
        mutedForeground: "214.3 12.8% 46%", // descriptionForeground #021a3c7a on background #8490A0 (L 57.3%): lightness only, for 4.5:1
        border: "#EAEDEF", // panel.border #6b7d8f1f on background
        primary: "35 89.3% 31%", // button.background #F29718 (L 52.2%): lightness only, for 4.5:1 as brand text
        primaryForeground: "35.5 98.4% 97%", // button.foreground #7E4B01 (L 24.9%): lightness only, for 4.5:1 on the darker fill
        destructive: "0 75% 51%", // errorForeground #E65050 (L 60.8%): lightness only, for 4.5:1
        destructiveForeground: "#FCFCFC",
        sidebar: "#F8F9FA", // sideBar.background
        charts: ["#F29718", "#6CBF43", "#21A1E2", "#A176CB", "#4ABC96"],
        ...STATUS_LIGHT,
      }),
      dark: buildPalette("dark", {
        background: "#10141C", // editor.background
        card: "#141821", // editorWidget.background
        foreground: "#BFBDB6", // editor.foreground #fcf8ecbd on background
        secondary: "#1E242F", // list.hoverBackground #47526640 on background
        secondaryForeground: "#BFBDB6",
        muted: "#141821",
        mutedForeground: "222.6 14.4% 57%", // descriptionForeground #c4d6fe6b on background #5C657B (L 42.2%): lightness only, for 4.5:1
        border: "#1B1F29", // panel.border
        primary: "#E6B450", // button.background, focusBorder
        primaryForeground: "40.2 53.2% 24%", // button.foreground #765B24 (L 30.2%): lightness only, for 4.5:1
        destructive: "#D95757", // errorForeground
        destructiveForeground: "#10141C",
        sidebar: "#0D1017", // sideBar.background
        charts: ["#E6B450", "#70BF56", "#4FBFFF", "#D0A1FF", "#93E2C8"],
        ...STATUS_DARK,
      }),
    },
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    // Latte (light) and Mocha (dark) from palette.json; mauve as the accent.
    source: "https://github.com/catppuccin/palette",
    licence: "MIT",
    swatch: ["#1E1E2E", "#CBA6F7", "#EFF1F5"],
    variants: {
      light: buildPalette("light", {
        background: "#EFF1F5", // base
        card: "#E6E9EF", // mantle
        foreground: "233.8 16% 30%", // text #4C4F69 (L 35.5%): lightness only, for 4.5:1
        secondary: "#CCD0DA", // surface0
        secondaryForeground: "233.3 12.8% 38%", // subtext1 #5C5F77 (L 41.4%): lightness only, for 4.5:1
        muted: "#E6E9EF", // mantle
        mutedForeground: "232.8 10.4% 44%", // subtext0 #6C6F85 (L 47.3%): lightness only, for 4.5:1
        border: "#BCC0CC", // surface1
        primary: "266 85% 51%", // mauve #8839EF (L 58%): lightness only, for 4.5:1
        primaryForeground: "#EFF1F5",
        destructive: "347.1 86.7% 43%", // red #D20F39 (L 44.1%): lightness only, for 4.5:1
        destructiveForeground: "#EFF1F5",
        sidebar: "#DCE0E8", // crust
        charts: ["#8839EF", "#1E66F5", "#40A02B", "#FE640B", "#179299"],
        ...STATUS_LIGHT,
        statusPending: "200 53% 33%", // FleetDeck 200 53% 35%: lightness only, for 4.5:1
        statusRunning: "123 46% 32%", // FleetDeck 123 46% 34%: lightness only, for 4.5:1
      }),
      dark: buildPalette("dark", {
        background: "#1E1E2E", // base
        card: "#181825", // mantle
        foreground: "#CDD6F4", // text
        secondary: "#313244", // surface0
        secondaryForeground: "#BAC2DE", // subtext1
        muted: "#181825", // mantle
        mutedForeground: "#A6ADC8", // subtext0
        border: "#45475A", // surface1
        primary: "#CBA6F7", // mauve
        primaryForeground: "#1E1E2E",
        destructive: "#F38BA8", // red
        destructiveForeground: "#1E1E2E",
        sidebar: "#11111B", // crust
        charts: ["#CBA6F7", "#89B4FA", "#A6E3A1", "#FAB387", "#94E2D5"],
        ...STATUS_DARK,
      }),
    },
  },
  {
    id: "everforest",
    name: "Everforest",
    // autoload/everforest.vim, background "medium".
    source: "https://github.com/sainnhe/everforest",
    licence: "MIT",
    swatch: ["#2D353B", "#A7C080", "#FDF6E3"],
    variants: {
      light: buildPalette("light", {
        background: "#FDF6E3", // bg0
        card: "#F4F0D9", // bg1
        foreground: "201.8 10.7% 29%", // fg #5C6A72 (L 40.4%): lightness only, for 4.5:1
        secondary: "#EFEBD4", // bg2
        secondaryForeground: "201.8 10.7% 38%", // fg #5C6A72 (L 40.4%): lightness only, for 4.5:1
        muted: "#F4F0D9", // bg1
        mutedForeground: "116.3 6.8% 41%", // grey2 #829181 (L 53.7%): lightness only, for 4.5:1
        border: "#E0DCC7", // bg4
        primary: "67.5 98.8% 20%", // green #8DA101 (L 31.8%): lightness only, for 4.5:1
        primaryForeground: "#FDF6E3",
        destructive: "1.1 92.2% 44%", // red #F85552 (L 64.7%): lightness only, for 4.5:1
        destructiveForeground: "#FDF6E3",
        sidebar: "#EFEBD4", // bg_dim
        charts: ["#8DA101", "#3A94C5", "#DFA000", "#DF69BA", "#35A77C"],
        ...STATUS_LIGHT,
        statusPending: "200 53% 34%", // FleetDeck 200 53% 35%: lightness only, for 4.5:1
        statusRunning: "123 46% 33%", // FleetDeck 123 46% 34%: lightness only, for 4.5:1
      }),
      dark: buildPalette("dark", {
        background: "#2D353B", // bg0
        card: "#343F44", // bg1
        foreground: "41 31.8% 76%", // fg #D3C6AA (L 74.7%): lightness only, keeps muted text distinct (1.25:1)
        secondary: "#3D484D", // bg2
        secondaryForeground: "#D3C6AA",
        muted: "#343F44", // bg1
        mutedForeground: "135 6.5% 70%", // grey2 #9DA9A0 (L 63.9%): lightness only, for 4.5:1
        border: "#475258", // bg3
        primary: "#A7C080", // green
        primaryForeground: "#2D353B",
        destructive: "358.8 67.5% 74%", // red #E67E80 (L 69.8%): lightness only, for 4.5:1
        destructiveForeground: "#2D353B",
        sidebar: "#232A2E", // bg_dim
        charts: ["#A7C080", "#7FBBB3", "#DBBC7F", "#D699B6", "#E69875"],
        ...STATUS_DARK,
        statusRunning: "148 48% 66%", // FleetDeck 148 48% 55%: lightness only, for 4.5:1
        statusPending: "200 52% 74%", // FleetDeck 200 52% 59%: lightness only, for 4.5:1
      }),
    },
  },
];

/** The user's mode choice, as `useThemeStore` keeps it. */
export type ThemeMode = "system" | "light" | "dark";

const BY_ID = new Map<ColorThemeId, ColorTheme>(
  COLOR_THEMES.map((theme) => [theme.id, theme]),
);

export function getColorTheme(id: ColorThemeId): ColorTheme {
  return BY_ID.get(id) ?? VALEON;
}

export function isColorThemeId(value: unknown): value is ColorThemeId {
  return (
    typeof value === "string" &&
    (COLOR_THEME_IDS as readonly string[]).includes(value)
  );
}

function variantsOf(theme: ColorTheme): ThemeVariant[] {
  return (["light", "dark"] as const).filter((v) => theme.variants[v]);
}

/** True when the theme ships exactly one variant (never Valeon). */
export function isSingleVariant(theme: ColorTheme): boolean {
  return variantsOf(theme).length === 1;
}

/**
 * The variant to show. Themes with both variants (and Valeon) follow the
 * mode, System following the OS; a single-variant theme always shows its
 * one variant. The stored mode is never changed.
 */
export function resolveVariant(
  theme: ColorTheme,
  mode: ThemeMode,
  prefersDark: boolean,
): ThemeVariant {
  const variants = variantsOf(theme);
  if (variants.length === 1 && variants[0]) return variants[0];
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  return prefersDark ? "dark" : "light";
}

/** Copy shown beside the disabled mode controls, or null. */
export function onlyVariantNote(theme: ColorTheme): string | null {
  const variants = variantsOf(theme);
  if (variants.length !== 1) return null;
  return `${theme.name} has only a ${variants[0]} variant`;
}

/**
 * The theme toggle (Ctrl+\\, the palette): System → Light → Dark, with the
 * mode as its addon. Under a single-variant theme it is disabled and its
 * addon says so briefly ("dark only"); cycling leaves the mode as it is.
 */
export function cycleThemeItem(
  mode: ThemeMode,
  theme: ColorTheme,
): { disabled: boolean; addon: string; next: ThemeMode } {
  const variants = variantsOf(theme);
  if (variants.length === 1) {
    return { disabled: true, addon: `${variants[0]} only`, next: mode };
  }
  const next: ThemeMode =
    mode === "system" ? "light" : mode === "light" ? "dark" : "system";
  return { disabled: false, addon: mode, next };
}

/** What to pass to `window:set-theme` for the native window. */
export function windowThemeFor(theme: ColorTheme, mode: ThemeMode): ThemeMode {
  const variants = variantsOf(theme);
  return variants.length === 1 && variants[0] ? variants[0] : mode;
}

/** Inline custom properties for a variant; `{}` for Valeon. */
export function cssVarsFor(
  theme: ColorTheme,
  variant: ThemeVariant,
): Record<string, string> {
  const palette = theme.variants[variant];
  if (!palette) return {};
  const vars: Record<string, string> = {};
  for (const token of THEME_TOKENS) vars[`--${token}`] = palette[token];
  vars["--particle-rgb"] = palette.particleRgb;
  return vars;
}

/** Shape of `object0-theme-snapshot`, read by the `index.html` script. */
export interface ThemeSnapshot {
  id: ColorThemeId;
  variants: Partial<
    Record<ThemeVariant, { background: string; vars: Record<string, string> }>
  >;
}

/**
 * JSON the start-up script applies before first paint, holding every
 * variant so the script can resolve the variant itself; null for Valeon.
 */
export function themeSnapshot(theme: ColorTheme): string | null {
  const variants = variantsOf(theme);
  if (variants.length === 0) return null;
  const snapshot: ThemeSnapshot = { id: theme.id, variants: {} };
  for (const variant of variants) {
    const palette = theme.variants[variant];
    if (!palette) continue;
    snapshot.variants[variant] = {
      background: palette.windowBackground,
      vars: cssVarsFor(theme, variant),
    };
  }
  return JSON.stringify(snapshot);
}

/**
 * localStorage keys, shared with the start-up script in index.html. The
 * theme store (zustand JSON: `{ state: { theme, colorTheme }, version }`)
 * lives under THEME_STORE_KEY; the snapshot is a separate raw JSON value.
 */
export const THEME_STORE_KEY = "object0-theme";
export const SNAPSHOT_KEY = "object0-theme-snapshot";

/** The parts of localStorage that storing a snapshot touches. */
export interface ThemeStorage {
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Saves the snapshot the start-up script applies, or clears it for Valeon. */
export function storeThemeSnapshot(
  storage: ThemeStorage,
  theme: ColorTheme,
): void {
  const snapshot = themeSnapshot(theme);
  if (snapshot) storage.setItem(SNAPSHOT_KEY, snapshot);
  else storage.removeItem(SNAPSHOT_KEY);
}

/** Valeon's window background, as `ThemeProvider` and `index.html` paint it. */
export const VALEON_WINDOW_BACKGROUND: Record<ThemeVariant, string> = {
  dark: "#161D19",
  light: "#F2F8F4",
};

/** The parts of `document.documentElement` that applying a theme touches. */
export interface ThemeRoot {
  classList: { toggle(name: string, force: boolean): unknown };
  style: {
    backgroundColor: string;
    readonly length: number;
    item(index: number): string;
    setProperty(name: string, value: string): void;
    removeProperty(name: string): unknown;
  };
}

/**
 * Applies a theme variant to `<html>`: the dark classes, the palette as
 * inline custom properties (which win over `:root` and `.dark`), and the
 * background. Every inline custom property is removed first, including the
 * ones the start-up script set, so switching back to Valeon leaves the
 * stylesheet as is.
 */
export function applyThemeToRoot(
  root: ThemeRoot,
  theme: ColorTheme,
  variant: ThemeVariant,
): void {
  const dark = variant === "dark";
  root.classList.toggle("dark", dark);
  root.classList.toggle("dark-mode", dark);
  for (let i = root.style.length - 1; i >= 0; i--) {
    const name = root.style.item(i);
    if (name.startsWith("--")) root.style.removeProperty(name);
  }
  for (const [name, value] of Object.entries(cssVarsFor(theme, variant))) {
    root.style.setProperty(name, value);
  }
  root.style.backgroundColor =
    theme.variants[variant]?.windowBackground ??
    VALEON_WINDOW_BACKGROUND[variant];
}

/**
 * The particle colour as `"r, g, b"`: the theme's `--particle-rgb` when set,
 * otherwise Valeon's gold (dark) or mid-green (light).
 */
export function particleColour(raw: string, isDark: boolean): string {
  const value = raw.trim();
  if (/^\d{1,3}, \d{1,3}, \d{1,3}$/.test(value)) return value;
  return isDark ? "216, 185, 90" : "54, 99, 70";
}

// --- Colour maths (WCAG 2.x) ---

type Rgb = [number, number, number];

interface Parsed {
  rgb: Rgb;
  alpha: number;
}

function parseHsl(value: string): Parsed {
  const match = value
    .trim()
    .match(/^(-?[\d.]+)\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*([\d.]+))?$/);
  if (!match) throw new Error(`Not an HSL triplet: "${value}"`);
  const h = (((Number(match[1]) % 360) + 360) % 360) / 360;
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  const k = (n: number) => (n + h * 12) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { rgb: [f(0) * 255, f(8) * 255, f(4) * 255], alpha };
}

/** True for a well-formed `"h s% l%"` (optionally `/ alpha`) value. */
export function isHslTriplet(value: string): boolean {
  try {
    parseHsl(value);
    return true;
  } catch {
    return false;
  }
}

/** HSL triplet → rounded 0–255 RGB (alpha ignored). */
export function hslToRgb(value: string): Rgb {
  const { rgb } = parseHsl(value);
  return [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2])];
}

/** HSL triplet → `#RRGGBB` (alpha ignored). */
export function hslToHex(value: string): string {
  return `#${hslToRgb(value)
    .map((c) => c.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** `#RRGGBB` → HSL triplet with one decimal, precise enough to round-trip. */
export function hexToHsl(hex: string): string {
  const m = hex.match(/^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  if (!m) throw new Error(`Not a hex colour: "${hex}"`);
  const [r, g, b] = [m[1], m[2], m[3]].map(
    (c) => Number.parseInt(c ?? "0", 16) / 255,
  ) as Rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const round = (n: number) => Math.round(n * 10) / 10;
  return `${round(h)} ${round(s * 100)}% ${round(l * 100)}%`;
}

function composite(top: Parsed, under: Rgb): Rgb {
  return top.rgb.map(
    (c, i) => c * top.alpha + (under[i] ?? 0) * (1 - top.alpha),
  ) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG contrast ratio of `fg` on `bg` (HSL triplets). A translucent `bg` is
 * composited over `base` (the variant's `--background`) first, then a
 * translucent `fg` over the result.
 */
export function contrastRatio(fg: string, bg: string, base = bg): number {
  const baseParsed = parseHsl(base);
  const bgRgb = composite(parseHsl(bg), baseParsed.rgb);
  const fgRgb = composite(parseHsl(fg), bgRgb);
  const a = luminance(fgRgb);
  const b = luminance(bgRgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
