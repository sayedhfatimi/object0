import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COLOR_THEMES, isHslTriplet, type ThemeVariant } from "./colorThemes";
import { AMBER_PAIRS, declsFor, pairRatio } from "./contrastInventory";

/**
 * object0's warning amber lives in index.css, one value per variant. Every
 * pair must hold in every variant of every colour theme: icons (and badge
 * or callout text on an amber tint) 3:1, amber text on a plain surface
 * 4.5:1 (owner, 2026-12-17: v1.5.0's light amber was ~2:1 as an icon).
 */

const BRIDGE = readFileSync(
  path.resolve(process.cwd(), "src/mainview/styles/uui-theme.css"),
  "utf8",
);
const APP = readFileSync(
  path.resolve(process.cwd(), "src/mainview/index.css"),
  "utf8",
);

function warning(selector: RegExp): string {
  const start = APP.search(selector);
  if (start < 0) throw new Error(`No ${selector} block in index.css`);
  const body = APP.slice(APP.indexOf("{", start), APP.indexOf("}", start));
  return body.match(/--warning:\s*([^;]+);/)?.[1]?.trim() ?? "";
}

const AMBER: Record<ThemeVariant, string> = {
  light: warning(/:root\s*\{/),
  dark: warning(/\.dark,\s*\.dark-mode\s*\{/),
};

describe("warning amber", () => {
  it("is an HSL triplet in each variant", () => {
    expect(isHslTriplet(AMBER.light), AMBER.light).toBe(true);
    expect(isHslTriplet(AMBER.dark), AMBER.dark).toBe(true);
  });

  it("keeps v1.5.0's dark amber (oklch(0.8 0.15 80), #F0B135)", () => {
    expect(AMBER.dark).toBe("39.8 86.2% 57.5%");
  });

  it.each(
    AMBER_PAIRS,
  )("$where: meets its floor in every theme variant", (pair) => {
    const floor = pair.kind === "icon" ? 3 : 4.5;
    const failures: string[] = [];
    for (const theme of COLOR_THEMES) {
      for (const variant of ["light", "dark"] as const) {
        if (theme.id !== "valeon" && !theme.variants[variant]) continue;
        const decls = {
          ...declsFor(BRIDGE, theme, variant),
          "--warning": AMBER[variant],
        };
        const ratio = pairRatio(decls, {
          id: pair.id,
          where: pair.where,
          text: "--warning",
          textAlpha: pair.textAlpha,
          on: pair.on,
        });
        if (!(ratio >= floor)) {
          failures.push(
            `${theme.id} ${variant}: ${ratio.toFixed(2)} < ${floor}`,
          );
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
