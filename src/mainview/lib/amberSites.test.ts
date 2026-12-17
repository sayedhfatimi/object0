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
      /\btext-warning\/\d+/.test(readFileSync(file, "utf8")),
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
    const row = src.slice(
      src.indexOf("<TableRow"),
      src.indexOf(">", src.indexOf("<TableRow")),
    );
    expect(row).not.toContain("opacity-");
  });
});
