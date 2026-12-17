// @vitest-environment node
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// The script reads the CHANGELOG.md two folders above itself, so each test
// runs a copy of it beside a fixture changelog instead of the real one.
const script = path.join(import.meta.dirname, "changelog-section.mjs");

const fixture = `# Changelog

## 2.0.0 — 2026-12-17

The big one.

### Changed

- Everything looks new.

## 1.5.0 — 2026-05-01

### Fixed

- A thing.
`;

let root: string;

function run(...args: string[]) {
  return spawnSync(
    process.execPath,
    [path.join(root, "scripts/release/changelog-section.mjs"), ...args],
    { cwd: root, encoding: "utf8" },
  );
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "object0-changelog-"));
  mkdirSync(path.join(root, "scripts/release"), { recursive: true });
  copyFileSync(
    script,
    path.join(root, "scripts/release/changelog-section.mjs"),
  );
  writeFileSync(path.join(root, "CHANGELOG.md"), fixture);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("changelog-section.mjs", () => {
  it("writes the tag's section as the release notes", () => {
    const result = run("--version", "v2.0.0", "--output", "RELEASE_NOTES.md");
    expect(result.status).toBe(0);
    expect(readFileSync(path.join(root, "RELEASE_NOTES.md"), "utf8")).toBe(
      "The big one.\n\n### Changed\n\n- Everything looks new.\n",
    );
  });

  it("accepts the version without its v", () => {
    const result = run("--version", "1.5.0", "--output", "RELEASE_NOTES.md");
    expect(result.status).toBe(0);
    expect(readFileSync(path.join(root, "RELEASE_NOTES.md"), "utf8")).toBe(
      "### Fixed\n\n- A thing.\n",
    );
  });

  it("fails without writing notes when the tag has no section", () => {
    const result = run("--version", "2.0.1", "--output", "RELEASE_NOTES.md");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      "CHANGELOG.md has no section for 2.0.1; add one before tagging.",
    );
    expect(existsSync(path.join(root, "RELEASE_NOTES.md"))).toBe(false);
  });

  it("fails on a pre-release tag with no section of its own", () => {
    const result = run(
      "--version",
      "2.0.0-rc.1",
      "--output",
      "RELEASE_NOTES.md",
    );
    expect(result.status).toBe(1);
  });

  it("fails when there is no CHANGELOG.md at all", () => {
    rmSync(path.join(root, "CHANGELOG.md"));
    const result = run("--version", "2.0.0", "--output", "RELEASE_NOTES.md");
    expect(result.status).not.toBe(0);
    expect(existsSync(path.join(root, "RELEASE_NOTES.md"))).toBe(false);
  });

  it("fails without its arguments", () => {
    expect(run("--version", "2.0.0").status).toBe(1);
    expect(run("--output", "RELEASE_NOTES.md").status).toBe(1);
  });
});
