import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "object0-theme";

/** Load a fresh store after seeding localStorage, as the app does at start-up. */
async function loadStore(
  stored?: unknown,
  others: Record<string, string> = {},
) {
  vi.resetModules();
  localStorage.clear();
  if (stored !== undefined) {
    localStorage.setItem(KEY, JSON.stringify(stored));
  }
  for (const [k, v] of Object.entries(others)) localStorage.setItem(k, v);
  const { useThemeStore } = await import("./useThemeStore");
  return useThemeStore;
}

describe("useThemeStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // B-8 (owner, 2026-12-17): a fresh install follows the OS, as FleetDeck
  // does. Until then (v1.5.0 to B-7) the default was dark.
  it("starts on System with nothing saved", async () => {
    const store = await loadStore();
    expect(store.getState().theme).toBe("system");
  });

  // Owner, 2026-12-17: a v1.5.0 user who never changed the theme saved no
  // theme key (zustand writes only on a change) and saw dark; they stay
  // dark. v1.5.0 writes object0-ui, v1.2 to v1.5 object0-share-history, on
  // every launch, and any version object0-tabs once a bucket opens; any of
  // them marks an upgrade.
  it("starts an upgrader with no saved theme on Dark", async () => {
    for (const key of ["object0-ui", "object0-share-history", "object0-tabs"]) {
      const store = await loadStore(undefined, {
        [key]: JSON.stringify({ state: {}, version: 0 }),
      });
      expect(store.getState().theme, key).toBe("dark");
    }
  });

  it("saves the first-run choice, so it holds on the next launch", async () => {
    // Fresh install: System is saved, so the object0-ui the app writes on
    // this launch doesn't turn the next launch into an "upgrade".
    await loadStore();
    const fresh = JSON.parse(localStorage.getItem(KEY) ?? "null");
    expect(fresh?.state?.theme).toBe("system");
    const next = await loadStore(fresh, { "object0-ui": "{}" });
    expect(next.getState().theme).toBe("system");

    // Upgrader: Dark is saved.
    await loadStore(undefined, { "object0-ui": "{}" });
    const upgraded = JSON.parse(localStorage.getItem(KEY) ?? "null");
    expect(upgraded?.state?.theme).toBe("dark");
    expect((await loadStore(upgraded)).getState().theme).toBe("dark");
  });

  it("keeps a saved light or dark choice whatever else is stored", async () => {
    const others = { "object0-ui": "{}", "object0-tabs": "{}" };
    const light = await loadStore(
      { state: { theme: "light" }, version: 1 },
      others,
    );
    expect(light.getState().theme).toBe("light");
    const dark = await loadStore(
      { state: { theme: "dark" }, version: 1 },
      others,
    );
    expect(dark.getState().theme).toBe("dark");
  });

  it("loads a saved v1 (v1.5.0) choice as that mode", async () => {
    const light = await loadStore({ state: { theme: "light" }, version: 1 });
    expect(light.getState().theme).toBe("light");

    const dark = await loadStore({ state: { theme: "dark" }, version: 1 });
    expect(dark.getState().theme).toBe("dark");
  });

  it("loads a saved v2 choice and colour theme", async () => {
    const store = await loadStore({
      state: { theme: "light", colorTheme: "github" },
      version: 2,
    });
    expect(store.getState().theme).toBe("light");
    expect(store.getState().colorTheme).toBe("github");
  });

  it("migrates the legacy daisyUI names", async () => {
    const nord = await loadStore({
      state: { theme: "light-nord" },
      version: 0,
    });
    expect(nord.getState().theme).toBe("light");

    const dim = await loadStore({ state: { theme: "dark-dim" }, version: 0 });
    expect(dim.getState().theme).toBe("dark");
  });

  it("falls back to dark for an unknown legacy name, as v1.5.0 did", async () => {
    const store = await loadStore({ state: { theme: "cupcake" }, version: 0 });
    expect(store.getState().theme).toBe("dark");
  });

  it("keeps a saved System choice", async () => {
    const store = await loadStore({
      state: { theme: "system", colorTheme: "valeon" },
      version: 3,
    });
    expect(store.getState().theme).toBe("system");
  });

  it("toggle cycles System → Light → Dark → System", async () => {
    const store = await loadStore();
    store.getState().toggle();
    expect(store.getState().theme).toBe("light");
    store.getState().toggle();
    expect(store.getState().theme).toBe("dark");
    store.getState().toggle();
    expect(store.getState().theme).toBe("system");
  });

  it("toggle leaves the mode alone under a single-variant colour theme", async () => {
    const store = await loadStore();
    store.getState().setColorTheme("nord");
    store.getState().toggle();
    expect(store.getState().theme).toBe("system");
    expect(store.getState().colorTheme).toBe("nord");
  });

  it("setTheme sets the choice and it survives a reload", async () => {
    const store = await loadStore();
    store.getState().setTheme("light");
    expect(store.getState().theme).toBe("light");

    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const reloaded = await loadStore(saved);
    expect(reloaded.getState().theme).toBe("light");
  });

  it("defaults to the Valeon colour theme, also for a saved v1 choice", async () => {
    const fresh = await loadStore();
    expect(fresh.getState().colorTheme).toBe("valeon");

    const v1 = await loadStore({ state: { theme: "light" }, version: 1 });
    expect(v1.getState().colorTheme).toBe("valeon");
  });

  it("keeps a chosen colour theme across a reload, with the mode", async () => {
    const store = await loadStore();
    store.getState().setTheme("dark");
    store.getState().setColorTheme("github");

    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const reloaded = await loadStore(saved);
    expect(reloaded.getState().colorTheme).toBe("github");
    expect(reloaded.getState().theme).toBe("dark");
  });

  it("falls back to Valeon for an unknown saved colour theme", async () => {
    const store = await loadStore({
      state: { theme: "light", colorTheme: "monokai" },
      version: 3,
    });
    expect(store.getState().colorTheme).toBe("valeon");
    expect(store.getState().theme).toBe("light");
  });

  it("resolves the variant on screen from the mode, the OS and the colour theme", async () => {
    const { resolvedVariantOf } = await import("./useThemeStore");
    const v = (theme: string, colorTheme: string, prefersDark: boolean) =>
      resolvedVariantOf(
        { theme, colorTheme } as Parameters<typeof resolvedVariantOf>[0],
        prefersDark,
      );
    expect(v("light", "valeon", true)).toBe("light");
    expect(v("dark", "github", false)).toBe("dark");
    expect(v("system", "valeon", true)).toBe("dark");
    expect(v("system", "valeon", false)).toBe("light");
    // Nord ships only a dark variant: it shows dark whatever the choice.
    expect(v("light", "nord", false)).toBe("dark");
  });
});
