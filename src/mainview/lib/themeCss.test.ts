import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, SELECTED_FILL_BARS, THEME_TOKENS } from "./colorThemes";
import VALEON_0_1_2 from "./themeCss.valeon-0.1.2.json";

/**
 * Proves the Valeon theme renders exactly as in 0.1.2: every `--uui-*`
 * variable, resolved through `var()`, keeps its 0.1.2 value in light and
 * dark. Reads the stylesheet from disk because Vitest stubs CSS imports.
 */

const CSS = readFileSync(
  path.resolve(process.cwd(), "src/mainview/styles/uui-theme.css"),
  "utf8",
);

type Decls = Record<string, string>;

function block(selector: RegExp): Decls {
  const start = CSS.search(selector);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const open = CSS.indexOf("{", start);
  const close = CSS.indexOf("}", open);
  const body = CSS.slice(open + 1, close).replace(/\/\*[\s\S]*?\*\//g, "");
  const decls: Decls = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    decls[match[1] as string] = (match[2] as string).trim();
  }
  return decls;
}

const ROOT = block(/:root\s*\{/);
const DARK = block(/\.dark,\s*\.dark-mode\s*\{/);
/** On `<html class="dark">` both blocks apply; dark wins where it declares. */
const DARK_CASCADE = { ...ROOT, ...DARK };

function resolve(decls: Decls, value: string, depth = 0): string {
  if (depth > 20) throw new Error(`var() loop in ${value}`);
  return value.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
    const inner = decls[name];
    if (inner === undefined) throw new Error(`Undefined ${name}`);
    return resolve(decls, inner, depth + 1);
  });
}

function resolvedUui(decls: Decls): Decls {
  const out: Decls = {};
  for (const name of Object.keys(decls).sort()) {
    if (name.startsWith("--uui-"))
      out[name] = resolve(decls, decls[name] ?? "");
  }
  return out;
}

const HSL_TRIPLET = /^-?[\d.]+\s+[\d.]+%\s+[\d.]+%(\s*\/\s*[\d.]+)?$/;

function baseColourVars(decls: Decls): string[] {
  return Object.entries(decls)
    .filter(
      ([name, value]) => !name.startsWith("--uui-") && HSL_TRIPLET.test(value),
    )
    .map(([name]) => name.slice(2))
    .sort();
}

describe("Valeon stylesheet", () => {
  it("resolves every --uui-* variable to its 0.1.2 value in light", () => {
    expect(resolvedUui(ROOT)).toEqual(VALEON_0_1_2.light);
  });

  it("resolves every --uui-* variable to its 0.1.2 value in dark", () => {
    expect(resolvedUui(DARK_CASCADE)).toEqual(VALEON_0_1_2.dark);
  });

  it("has no literal hsl(<number> in any --uui-* declaration", () => {
    for (const decls of [ROOT, DARK]) {
      for (const [name, value] of Object.entries(decls)) {
        if (name.startsWith("--uui-")) {
          expect(value, name).not.toMatch(/hsl\(\s*\d/);
        }
      }
    }
  });

  it("declares exactly the ThemeToken base colours in each block", () => {
    const expected = [...THEME_TOKENS].sort();
    expect(baseColourVars(ROOT)).toEqual(expected);
    expect(baseColourVars(DARK)).toEqual(expected);
  });
});

describe("Valeon's selected-item fill", () => {
  // --sidebar-accent is the selected nav item (on --sidebar), the focused row
  // in menus, selects and the palette (on --popover, with --card around
  // them), and the sandbox, update and onboarding bars (on --background).
  // Dark themes must make it stand out as much as Valeon dark does on each
  // surface: sidebar 1.2092, card and popover 1.0509, background 1.1487.
  // Light themes are held to Valeon light's smallest ratio across those
  // surfaces, 1.1183 (on the sidebar): matching every surface would push
  // brand text on the fill below 4.5:1.
  const ratioOn = (decls: Record<string, string>, surface: string) =>
    contrastRatio(decls["--sidebar-accent"] ?? "", decls[`--${surface}`] ?? "");

  /**
   * A bar pins Valeon's ratio rounded up to 4 decimals: never below it, so a
   * fill can't stand out less than Valeon's, and at most 1e-4 above.
   */
  const expectPinned = (bar: number, valeon: number) => {
    expect(bar).toBeGreaterThanOrEqual(valeon);
    expect(bar - valeon).toBeLessThan(1e-4);
  };

  it("records Valeon dark's ratio on each surface", () => {
    expectPinned(
      SELECTED_FILL_BARS.dark.sidebar,
      ratioOn(DARK_CASCADE, "sidebar"),
    );
    expectPinned(
      SELECTED_FILL_BARS.dark.card,
      Math.max(ratioOn(DARK_CASCADE, "card"), ratioOn(DARK_CASCADE, "popover")),
    );
    expectPinned(
      SELECTED_FILL_BARS.dark.background,
      ratioOn(DARK_CASCADE, "background"),
    );
  });

  it("records Valeon light's smallest ratio, for every surface", () => {
    const smallest = Math.min(
      ...["sidebar", "popover", "card", "background"].map((s) =>
        ratioOn(ROOT, s),
      ),
    );
    for (const surface of ["sidebar", "card", "background"] as const) {
      expectPinned(SELECTED_FILL_BARS.light[surface], smallest);
    }
  });
});

describe("placeholder token", () => {
  // The textarea placeholder was drawn in the muted colour at 75% opacity. Its own
  // token must render exactly that in Valeon: the muted colour at 75%.
  it.each([
    ["light", ROOT],
    ["dark", DARK_CASCADE],
  ] as const)("resolves to today's placeholder in %s", (_, decls) => {
    expect(resolve(decls, decls["--placeholder"] ?? "")).toBe(
      `${resolve(decls, decls["--muted-foreground"] ?? "")} / 0.75`,
    );
  });
});

describe("placeholder wiring", () => {
  // The token only matters if the textarea uses it and Tailwind maps it.
  const controls = readFileSync(
    path.resolve(process.cwd(), "src/mainview/components/app/Controls.tsx"),
    "utf8",
  );
  const textarea = controls.slice(controls.indexOf("export function Textarea"));

  it("the textarea draws its placeholder in the placeholder colour", () => {
    const className = textarea.match(/"([^"]*placeholder:[^"]*)"/)?.[1] ?? "";
    expect(className.split(/\s+/)).toContain(
      "placeholder:text-input-placeholder",
    );
  });

  it("maps the Tailwind colour to the placeholder token", () => {
    expect(CSS).toMatch(
      /--color-input-placeholder:\s*hsl\(var\(--placeholder\)\);/,
    );
  });
});
