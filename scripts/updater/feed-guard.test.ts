import { describe, expect, it } from "vitest";
import {
  defaultLookupDarwinKeys,
  isDefaultLookupDarwinKey,
} from "./feed-guard.mjs";

describe("isDefaultLookupDarwinKey", () => {
  it("flags the plain macOS keys", () => {
    expect(isDefaultLookupDarwinKey("darwin-aarch64")).toBe(true);
    expect(isDefaultLookupDarwinKey("darwin-x86_64")).toBe(true);
  });

  it("flags every installer key the plugin looks up", () => {
    // tauri-utils reports every macOS binary, bare or bundled, as an app, so
    // even a bare binary looks up `darwin-<arch>-app` first.
    for (const installer of ["app", "appimage", "deb", "rpm", "msi", "nsis"]) {
      expect(isDefaultLookupDarwinKey(`darwin-aarch64-${installer}`)).toBe(
        true,
      );
    }
  });

  it("allows keys outside the plugin's default lookup", () => {
    expect(isDefaultLookupDarwinKey("darwin-aarch64-bundle")).toBe(false);
    expect(isDefaultLookupDarwinKey("darwin-aarch64-app-v2")).toBe(false);
  });

  it("leaves other systems alone", () => {
    for (const key of [
      "linux-x86_64",
      "linux-x86_64-appimage",
      "windows-x86_64",
      "windows-x86_64-nsis",
    ]) {
      expect(isDefaultLookupDarwinKey(key)).toBe(false);
    }
  });
});

describe("defaultLookupDarwinKeys", () => {
  it("lists the reachable macOS keys in a feed", () => {
    expect(
      defaultLookupDarwinKeys({
        version: "2.0.0",
        platforms: {
          "linux-x86_64": {},
          "darwin-aarch64": {},
          "darwin-x86_64-app": {},
          "darwin-aarch64-bundle": {},
        },
      }),
    ).toEqual(["darwin-aarch64", "darwin-x86_64-app"]);
  });

  it("passes a feed with none", () => {
    expect(
      defaultLookupDarwinKeys({
        version: "1.5.0",
        platforms: {
          "linux-x86_64": {},
          "linux-x86_64-appimage": {},
          "windows-x86_64": {},
          "windows-x86_64-nsis": {},
        },
      }),
    ).toEqual([]);
    expect(defaultLookupDarwinKeys({ version: "1.5.0" })).toEqual([]);
  });
});
