import { describe, expect, it } from "vitest";
import { updateNotice } from "./updateNotice";

describe("updateNotice", () => {
  it("tells a package-manager install to update through its package manager", () => {
    expect(updateNotice("packageManager", true, "2.0.0")).toBe(
      "object0 v2.0.0 is available. This copy was installed with a package manager, so update it there (on Arch, object0-bin from the AUR).",
    );
  });

  it("tells a standalone binary to download the new version", () => {
    expect(updateNotice("manual", true, "2.0.0")).toBe(
      "object0 v2.0.0 is available. This copy can't update itself, so download the new version from github.com/sayedhfatimi/object0/releases.",
    );
  });

  it("says nothing to a copy that updates itself or has no updates", () => {
    expect(updateNotice("selfUpdate", true, "2.0.0")).toBeNull();
    expect(updateNotice("unavailable", true, "2.0.0")).toBeNull();
    expect(updateNotice(null, true, "2.0.0")).toBeNull();
  });

  it("says nothing until a version is available", () => {
    expect(updateNotice("manual", false, "2.0.0")).toBeNull();
    expect(updateNotice("packageManager", true, null)).toBeNull();
  });
});
