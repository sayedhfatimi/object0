import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The vault screens show object0's rendered mark (public/brand/, from
 * valeon-figures specs/brand/object0.yaml), light or dark by the resolved
 * variant (the `dark` variant follows the class applyThemeToRoot sets). The
 * mark's dot is the one gold element beside the logo: in dark mode the
 * brand colour is that same gold, so the heading under the mark turns to
 * the neutral text colour there.
 */

const ROOT = path.resolve(process.cwd(), "src/mainview/components/vault");
const SCREENS = ["SetupScreen.tsx", "UnlockScreen.tsx", "RecoveryFlow.tsx"];

function header(file: string): string {
  const src = readFileSync(path.join(ROOT, file), "utf8");
  const start = src.indexOf("/brand/object0-mark.svg");
  const end = src.indexOf("</h1>", start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return src.slice(start, end);
}

const classOf = (block: string, after: string) =>
  block.slice(block.indexOf(after)).match(/className="([^"]*)"/)?.[1] ?? "";

describe.each(SCREENS)("%s brand header", (file) => {
  it("shows the light mark on light pages and the dark mark on dark ones", () => {
    const block = header(file);
    expect(classOf(block, "/brand/object0-mark.svg").split(" ")).toContain(
      "dark:hidden",
    );
    expect(
      classOf(block, "/brand/object0-mark.on-dark.svg").split(" "),
    ).toEqual(expect.arrayContaining(["hidden", "dark:block"]));
  });

  it("sets no gold heading beside the mark in dark mode", () => {
    const classes = classOf(header(file), "<h1").split(" ");
    expect(classes).toContain("text-fg-brand-primary");
    expect(classes).toContain("dark:text-fg-primary");
  });
});
