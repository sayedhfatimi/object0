import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AMBER_PAIRS } from "./contrastInventory";

/**
 * The amber pairs in contrastInventory.ts assume the amber is drawn at
 * full strength except where a pair says otherwise. These checks keep the
 * components to that, so a dimmed amber can't slip under 3:1 again.
 */

const ROOT = path.resolve(process.cwd(), "src/mainview");
const read = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");

function appSources(dir = ROOT): string[] {
  const vendored = /components\/(base|application|foundations|shared-assets)\//;
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return appSources(file);
    return /\.tsx?$/.test(name) &&
      !/\.test\./.test(name) &&
      !vendored.test(file)
      ? [file]
      : [];
  });
}

describe("amber in components", () => {
  it("is never drawn with an opacity modifier", () => {
    const offenders = appSources().filter((file) =>
      /\b(text|fill|stroke)-warning\/\d+/.test(readFileSync(file, "utf8")),
    );
    expect(offenders.map((f) => path.relative(ROOT, f))).toEqual([]);
  });

  it("dims a finished job to the opacity its inventory pair assumes", () => {
    const pair = AMBER_PAIRS.find((p) => p.id === "amber-icon-done-job");
    const opacity = Math.round((pair?.textAlpha ?? 1) * 100);
    expect(read("components/jobs/JobItem.tsx")).toContain(
      `isDone ? "opacity-${opacity} hover:opacity-100"`,
    );
  });

  it("doesn't dim an expired share row's amber icon and badge", () => {
    const src = read("components/share/ShareHistory.tsx");
    const start = src.indexOf("<TableRow");
    const className = src
      .slice(start)
      .match(/className=(\{`[^`]*`\}|"[^"]*")/)?.[1];
    expect(className).toBeDefined();
    expect(className).not.toContain("opacity-");
  });

  // A ghost button's own hover (text-tertiary_hover) would turn an amber
  // button neutral; v1.5.0's amber sync buttons stayed amber on hover.
  // ShareHistory's Clear Expired turned neutral on hover in v1.5.0 too
  // (shadcn's ghost hover won there), so it keeps doing so.
  const NEUTRAL_ON_HOVER_IN_V150 = ["components/share/ShareHistory.tsx"];
  it("keeps amber ghost buttons amber on hover", () => {
    const offenders: string[] = [];
    for (const file of appSources()) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/variant="ghost"/g)) {
        const tail = src.slice(m.index, m.index + 400);
        const cls = tail.match(/className=(\{`[^`]*`\}|"[^"]*")/)?.[1] ?? "";
        if (
          /(?<![:\w-])text-warning\b/.test(cls) &&
          !cls.includes("hover:text-warning") &&
          !NEUTRAL_ON_HOVER_IN_V150.includes(path.relative(ROOT, file))
        ) {
          const line = src.slice(0, m.index).split("\n").length;
          offenders.push(`${path.relative(ROOT, file)}:${line}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
