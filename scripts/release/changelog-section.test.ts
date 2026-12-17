import { describe, expect, it } from "vitest";
import { extractSection } from "./changelog-section.mjs";

const changelog = `# Changelog

## Unreleased

Not out yet.

### Fixed

- Something pending.

## 0.1.1 — 2026-12-14

A small fix release.

### Fixed

- One thing.

## 0.1.0 — 2026-12-13

The first release.

### Added

- Everything.
`;

describe("extractSection", () => {
  it("extracts a version's notes", () => {
    expect(extractSection(changelog, "0.1.1")).toBe(
      "A small fix release.\n\n### Fixed\n\n- One thing.",
    );
  });

  it("stops at the next version heading", () => {
    const section = extractSection(changelog, "0.1.1");
    expect(section).not.toContain("The first release.");
    expect(section).not.toContain("Everything.");
  });

  it("returns null for a version with no section", () => {
    expect(extractSection(changelog, "0.2.0")).toBeNull();
  });

  it("treats an empty section as missing", () => {
    expect(
      extractSection(
        "## 0.1.1 — 2026-12-20\n\n## 0.1.0 — 2026-12-13\n\nx\n",
        "0.1.1",
      ),
    ).toBeNull();
  });

  it("does not match a longer version", () => {
    expect(
      extractSection("## 0.1.10 — 2026-12-20\n\nLater.\n", "0.1.1"),
    ).toBeNull();
  });

  it("ignores an Unreleased section", () => {
    expect(extractSection(changelog, "Unreleased")).toBeNull();
    expect(extractSection(changelog, "0.1.1")).not.toContain("Not out yet.");
  });
});
