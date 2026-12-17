import { describe, expect, it } from "vitest";
import { updateNotice } from "./updateNotice";

const DOWNLOAD =
  "object0 v2.0.0 is available. This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases.";

describe("updateNotice", () => {
  it("tells a package-manager install to update through its package manager", () => {
    expect(updateNotice("packageManager", true, "2.0.0", "linux")).toBe(
      "object0 v2.0.0 is available. This copy was installed with a package manager, so update it there (on Arch, object0-bin from the AUR).",
    );
  });

  it("tells a standalone Linux or Windows binary to download the new version", () => {
    expect(updateNotice("manual", true, "2.0.0", "linux")).toBe(DOWNLOAD);
    expect(updateNotice("manual", true, "2.0.0", "windows")).toBe(DOWNLOAD);
  });

  it("also tells a macOS copy opened from its disk image to move it to Applications", () => {
    expect(updateNotice("manual", true, "2.0.0", "macos")).toBe(
      "object0 v2.0.0 is available. This copy can't update itself. Download the new version from github.com/sayedhfatimi/object0/releases, or if you opened object0 from its disk image, move it to Applications first.",
    );
  });

  it("gives the plain download text while the system is unknown", () => {
    expect(updateNotice("manual", true, "2.0.0", null)).toBe(DOWNLOAD);
  });

  it("says nothing to a copy that updates itself or has no updates", () => {
    expect(updateNotice("selfUpdate", true, "2.0.0", "macos")).toBeNull();
    expect(updateNotice("unavailable", true, "2.0.0", "linux")).toBeNull();
    expect(updateNotice(null, true, "2.0.0", "linux")).toBeNull();
  });

  it("says nothing until a version is available", () => {
    expect(updateNotice("manual", false, "2.0.0", "macos")).toBeNull();
    expect(updateNotice("packageManager", true, null, "linux")).toBeNull();
  });
});
