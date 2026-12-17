// @vitest-environment node
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const build = path.join(import.meta.dirname, "build-static-manifest.mjs");
const verify = path.join(import.meta.dirname, "verify-static-manifest.mjs");

let dir: string;

function run(script: string, ...args: string[]) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: dir,
    encoding: "utf8",
  });
}

function buildEntry(target: string, ...extra: string[]) {
  return run(
    build,
    "--version",
    "2.0.0",
    "--target",
    target,
    "--artifact",
    "object0.app.tar.gz",
    "--base-url",
    "https://github.com/sayedhfatimi/object0/releases/download/v2.0.0",
    "--output",
    "latest.json",
    ...extra,
  );
}

function writeFeed(platforms: Record<string, unknown>) {
  const entry = { signature: "sig", url: "https://example.test/a.tar.gz" };
  writeFileSync(
    path.join(dir, "latest.json"),
    JSON.stringify({
      version: "2.0.0",
      notes: "",
      pub_date: "2026-12-17T00:00:00Z",
      platforms: Object.fromEntries(
        Object.entries(platforms).map(([key]) => [key, entry]),
      ),
    }),
  );
}

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "object0-feed-"));
  writeFileSync(path.join(dir, "object0.app.tar.gz"), "archive");
  writeFileSync(path.join(dir, "object0.app.tar.gz.sig"), "signature");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("build-static-manifest.mjs", () => {
  it("refuses a macOS key every macOS copy looks up", () => {
    for (const target of ["darwin-aarch64", "darwin-aarch64-app"]) {
      const result = buildEntry(target);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(target);
      expect(existsSync(path.join(dir, "latest.json"))).toBe(false);
    }
  });

  it("refuses to carry such a key forward when merging", () => {
    writeFeed({ "linux-x86_64": {}, "darwin-x86_64": {} });
    const before = readFileSync(path.join(dir, "latest.json"), "utf8");
    const result = buildEntry("windows-x86_64", "--merge");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("darwin-x86_64");
    expect(readFileSync(path.join(dir, "latest.json"), "utf8")).toBe(before);
  });

  it("writes other keys", () => {
    expect(buildEntry("linux-x86_64").status).toBe(0);
    expect(buildEntry("darwin-aarch64-bundle", "--merge").status).toBe(0);
    const feed = JSON.parse(
      readFileSync(path.join(dir, "latest.json"), "utf8"),
    );
    expect(Object.keys(feed.platforms)).toEqual([
      "linux-x86_64",
      "darwin-aarch64-bundle",
    ]);
  });
});

describe("verify-static-manifest.mjs", () => {
  it("fails a feed with a macOS key every macOS copy looks up", () => {
    writeFeed({ "linux-x86_64": {}, "darwin-aarch64-app": {} });
    const result = run(
      verify,
      "--manifest",
      "latest.json",
      "--target",
      "linux-x86_64",
      "--skip-artifact",
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("darwin-aarch64-app");
  });

  it("passes a feed without one", () => {
    writeFeed({ "linux-x86_64": {}, "windows-x86_64": {} });
    const result = run(
      verify,
      "--manifest",
      "latest.json",
      "--target",
      "linux-x86_64",
      "--skip-artifact",
    );
    expect(result.status).toBe(0);
  });
});
