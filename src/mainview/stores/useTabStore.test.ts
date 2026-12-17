import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "object0-tabs";

async function loadStore(stored?: unknown) {
  vi.resetModules();
  localStorage.clear();
  if (stored !== undefined) {
    localStorage.setItem(KEY, JSON.stringify(stored));
  }
  const { useTabStore } = await import("./useTabStore");
  return useTabStore;
}

const tab = (bucket: string) => ({
  profileId: "p1",
  profileName: "Profile",
  bucket,
  prefix: "",
});

describe("useTabStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts empty", async () => {
    const s = (await loadStore()).getState();
    expect(s.tabs).toEqual([]);
    expect(s.activeTabId).toBeNull();
  });

  it("addTab appends, activates and returns the new id", async () => {
    const store = await loadStore();
    const id = store.getState().addTab(tab("a"));
    expect(store.getState().tabs).toEqual([{ ...tab("a"), id }]);
    expect(store.getState().activeTabId).toBe(id);
  });

  it("openBucket switches to an existing tab instead of adding one", async () => {
    const store = await loadStore();
    const a = store.getState().addTab(tab("a"));
    store.getState().addTab(tab("b"));
    store.getState().openBucket("p1", "Profile", "a");
    expect(store.getState().tabs).toHaveLength(2);
    expect(store.getState().activeTabId).toBe(a);

    store.getState().openBucket("p2", "Other", "a");
    expect(store.getState().tabs).toHaveLength(3);
    expect(store.getState().tabs[2]).toMatchObject({
      profileId: "p2",
      profileName: "Other",
      bucket: "a",
      prefix: "",
    });
  });

  it("removing the active tab activates the neighbour that takes its place", async () => {
    const store = await loadStore();
    const a = store.getState().addTab(tab("a"));
    const b = store.getState().addTab(tab("b"));
    const c = store.getState().addTab(tab("c"));

    store.getState().setActiveTab(b);
    store.getState().removeTab(b);
    expect(store.getState().activeTabId).toBe(c);

    store.getState().removeTab(c);
    expect(store.getState().activeTabId).toBe(a);

    store.getState().removeTab(a);
    expect(store.getState().activeTabId).toBeNull();
    expect(store.getState().tabs).toEqual([]);
  });

  it("removing an inactive tab keeps the active one", async () => {
    const store = await loadStore();
    const a = store.getState().addTab(tab("a"));
    const b = store.getState().addTab(tab("b"));
    store.getState().removeTab(a);
    expect(store.getState().activeTabId).toBe(b);
  });

  it("updateTabPrefix changes only that tab", async () => {
    const store = await loadStore();
    const a = store.getState().addTab(tab("a"));
    const b = store.getState().addTab(tab("b"));
    store.getState().updateTabPrefix(a, "docs/");
    expect(store.getState().tabs.find((t) => t.id === a)?.prefix).toBe("docs/");
    expect(store.getState().tabs.find((t) => t.id === b)?.prefix).toBe("");
  });

  it("restores saved tabs and the active tab", async () => {
    const saved = {
      state: {
        tabs: [{ id: "t1", ...tab("a"), prefix: "x/" }],
        activeTabId: "t1",
      },
      version: 0,
    };
    const store = await loadStore(saved);
    expect(store.getState().tabs).toEqual(saved.state.tabs);
    expect(store.getState().activeTabId).toBe("t1");
  });
});
