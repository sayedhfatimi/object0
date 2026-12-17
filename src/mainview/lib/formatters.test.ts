import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatBytes,
  formatDate,
  formatDuration,
  formatETA,
  formatRelativeDate,
  formatSpeed,
  getExtension,
  getFileName,
} from "./formatters";

// vitest.config.ts pins TZ=UTC and an en-US locale for these.
const NOW = new Date("2026-03-10T12:00:00Z");

describe("formatBytes", () => {
  it("formats zero as 0 B", () => {
    expect(formatBytes(0)).toBe("0 B");
  });

  it("uses binary units and one decimal by default", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5 MB");
    expect(formatBytes(1.25 * 1024 ** 3)).toBe("1.3 GB");
    expect(formatBytes(1024 ** 5)).toBe("1 PB");
  });

  it("honours the decimals argument", () => {
    expect(formatBytes(1.25 * 1024 ** 3, 2)).toBe("1.25 GB");
    expect(formatBytes(1536, 0)).toBe("2 KB");
  });
});

describe("formatSpeed", () => {
  it("appends /s to the byte size", () => {
    expect(formatSpeed(2048)).toBe("2 KB/s");
    expect(formatSpeed(0)).toBe("0 B/s");
  });
});

describe("formatETA", () => {
  it("shows a dash for zero or negative", () => {
    expect(formatETA(0)).toBe("—");
    expect(formatETA(-5)).toBe("—");
  });

  it("formats seconds, minutes and hours", () => {
    expect(formatETA(45)).toBe("45s");
    expect(formatETA(61)).toBe("1m 1s");
    expect(formatETA(120)).toBe("2m 0s");
    expect(formatETA(3661)).toBe("1h 1m");
  });
});

describe("formatDuration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a dash without a start", () => {
    expect(formatDuration("")).toBe("—");
  });

  it("formats closed intervals", () => {
    const start = "2026-03-10T10:00:00Z";
    expect(formatDuration(start, "2026-03-10T10:00:00.500Z")).toBe("<1s");
    expect(formatDuration(start, "2026-03-10T10:00:45Z")).toBe("45s");
    expect(formatDuration(start, "2026-03-10T10:02:00Z")).toBe("2m");
    expect(formatDuration(start, "2026-03-10T10:02:05Z")).toBe("2m 5s");
    expect(formatDuration(start, "2026-03-10T11:00:00Z")).toBe("1h");
    expect(formatDuration(start, "2026-03-10T11:01:30Z")).toBe("1h 1m");
  });

  it("clamps negative intervals to zero", () => {
    expect(formatDuration("2026-03-10T10:00:10Z", "2026-03-10T10:00:00Z")).toBe(
      "<1s",
    );
  });

  it("measures an open interval to now", () => {
    expect(formatDuration("2026-03-10T11:59:30Z")).toBe("30s");
  });
});

describe("formatRelativeDate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("buckets recent dates", () => {
    expect(formatRelativeDate("2026-03-10T11:59:30Z")).toBe("just now");
    expect(formatRelativeDate("2026-03-10T11:55:00Z")).toBe("5m ago");
    expect(formatRelativeDate("2026-03-10T09:00:00Z")).toBe("3h ago");
    expect(formatRelativeDate("2026-03-08T12:00:00Z")).toBe("2d ago");
  });

  it("falls back to a short date after a week", () => {
    expect(formatRelativeDate("2026-01-15T08:00:00Z")).toBe("Jan 15, 2026");
  });
});

describe("formatDate", () => {
  it("shows a dash for an empty value", () => {
    expect(formatDate("")).toBe("—");
  });

  it("formats date and time in the host locale", () => {
    // ICU 72+ puts a narrow no-break space before PM; compare as plain spaces.
    expect(formatDate("2026-01-15T13:45:00Z").replace(/\s/g, " ")).toBe(
      "Jan 15, 2026, 01:45 PM",
    );
  });
});

describe("getExtension", () => {
  it("returns the lower-cased last extension", () => {
    expect(getExtension("photos/IMG.JPG")).toBe("jpg");
    expect(getExtension("archive.tar.gz")).toBe("gz");
  });

  it("returns an empty string without a dot", () => {
    expect(getExtension("README")).toBe("");
  });
});

describe("getFileName", () => {
  it("returns the last path segment", () => {
    expect(getFileName("a/b/c.txt")).toBe("c.txt");
    expect(getFileName("c.txt")).toBe("c.txt");
  });

  it("returns the key itself for a folder key", () => {
    expect(getFileName("a/b/")).toBe("a/b/");
  });
});
