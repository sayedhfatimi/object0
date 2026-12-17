import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "object0-theme";

/** Load a fresh store after seeding localStorage, as the app does at start-up. */
async function loadStore(stored?: unknown) {
  vi.resetModules();
  localStorage.clear();
  if (stored !== undefined) {
    localStorage.setItem(KEY, JSON.stringify(stored));
  }
  const { useThemeStore } = await import("./useThemeStore");
  return useThemeStore;
}

describe("useThemeStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to dark", async () => {
    const store = await loadStore();
    expect(store.getState().theme).toBe("dark");
  });

  it("loads a saved v1 choice", async () => {
    const light = await loadStore({ state: { theme: "light" }, version: 1 });
    expect(light.getState().theme).toBe("light");

    const dark = await loadStore({ state: { theme: "dark" }, version: 1 });
    expect(dark.getState().theme).toBe("dark");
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

  it("falls back to dark for an unknown legacy name", async () => {
    const store = await loadStore({ state: { theme: "cupcake" }, version: 0 });
    expect(store.getState().theme).toBe("dark");
  });

  it("toggle flips between light and dark", async () => {
    const store = await loadStore();
    store.getState().toggle();
    expect(store.getState().theme).toBe("light");
    store.getState().toggle();
    expect(store.getState().theme).toBe("dark");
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
    expect(v1.getState().theme).toBe("light");
  });

  it("keeps a chosen colour theme across a reload, with the light/dark choice", async () => {
    const store = await loadStore();
    store.getState().setTheme("light");
    store.getState().setColorTheme("github");

    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const reloaded = await loadStore(saved);
    expect(reloaded.getState().colorTheme).toBe("github");
    expect(reloaded.getState().theme).toBe("light");
  });

  it("falls back to Valeon for an unknown saved colour theme", async () => {
    const store = await loadStore({
      state: { theme: "light", colorTheme: "monokai" },
      version: 2,
    });
    expect(store.getState().colorTheme).toBe("valeon");
    expect(store.getState().theme).toBe("light");
  });

  it("toggle leaves the colour theme alone", async () => {
    const store = await loadStore();
    store.getState().setColorTheme("catppuccin");
    store.getState().toggle();
    expect(store.getState().colorTheme).toBe("catppuccin");
  });

  it("resolves the variant on screen from both choices", async () => {
    const { resolvedVariantOf } = await import("./useThemeStore");
    expect(resolvedVariantOf({ theme: "light", colorTheme: "valeon" })).toBe(
      "light",
    );
    expect(resolvedVariantOf({ theme: "dark", colorTheme: "github" })).toBe(
      "dark",
    );
    // Nord ships only a dark variant: it shows dark whatever the choice.
    expect(resolvedVariantOf({ theme: "light", colorTheme: "nord" })).toBe(
      "dark",
    );
  });
});
