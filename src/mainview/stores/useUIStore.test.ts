import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "object0-ui";

async function loadStore(stored?: unknown) {
  vi.resetModules();
  localStorage.clear();
  if (stored !== undefined) {
    localStorage.setItem(KEY, JSON.stringify(stored));
  }
  const { useUIStore } = await import("./useUIStore");
  return useUIStore;
}

describe("useUIStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("starts with the v1.5.0 defaults", async () => {
    const s = (await loadStore()).getState();
    expect(s).toMatchObject({
      sidebarCollapsed: false,
      viewMode: "table",
      pageSize: 100,
      jobPanelOpen: false,
      desktopNotifications: true,
      persistShareHistory: false,
      jobConcurrency: 3,
      folderSyncListDensity: "comfortable",
      syncEntryPreference: null,
      platform: null,
      settingsOpen: false,
      objectSearchOpen: false,
    });
  });

  it("toggles the sidebar", async () => {
    const store = await loadStore();
    store.getState().toggleSidebar();
    expect(store.getState().sidebarCollapsed).toBe(true);
    store.getState().toggleSidebar();
    expect(store.getState().sidebarCollapsed).toBe(false);
  });

  it("opens the sync chooser without a preference", async () => {
    const store = await loadStore();
    store.getState().openSyncEntry();
    expect(store.getState().syncChooserOpen).toBe(true);
    expect(store.getState().syncDialogOpen).toBe(false);
    expect(store.getState().folderSyncPanelOpen).toBe(false);
  });

  it("opens the preferred sync entry directly", async () => {
    const store = await loadStore();
    store.getState().setSyncEntryPreference("object-sync");
    store.getState().openSyncEntry();
    expect(store.getState().syncDialogOpen).toBe(true);
    expect(store.getState().syncChooserOpen).toBe(false);

    const other = await loadStore();
    other.getState().setSyncEntryPreference("live-folder-sync");
    other.getState().openSyncEntry();
    expect(other.getState().folderSyncPanelOpen).toBe(true);
    expect(other.getState().syncChooserOpen).toBe(false);
  });

  it("opens and closes the share and transfer dialogs with their targets", async () => {
    const store = await loadStore();
    const target = { key: "a.txt", bucket: "b", profileId: "p" };
    store.getState().openShareDialog(target);
    expect(store.getState().shareDialogOpen).toBe(true);
    expect(store.getState().shareTarget).toEqual(target);
    store.getState().closeShareDialog();
    expect(store.getState().shareDialogOpen).toBe(false);
    expect(store.getState().shareTarget).toBeNull();

    store.getState().openTransferDialog({ keys: ["a"], defaultMode: "move" });
    expect(store.getState().transferDialogOpen).toBe(true);
    expect(store.getState().transferTarget).toEqual({
      keys: ["a"],
      defaultMode: "move",
    });
    store.getState().closeTransferDialog();
    expect(store.getState().transferDialogOpen).toBe(false);
    expect(store.getState().transferTarget).toBeNull();
  });

  it("persists only the user preferences", async () => {
    const store = await loadStore();
    store.getState().setViewMode("grid");
    store.getState().setJobPanelOpen(true);
    store.getState().setSettingsOpen(true);
    store.getState().setPlatform("linux");
    store.getState().setJobConcurrency(5);

    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    expect(Object.keys(saved.state).sort()).toEqual(
      [
        "desktopNotifications",
        "folderSyncListDensity",
        "jobConcurrency",
        "pageSize",
        "persistShareHistory",
        "sidebarCollapsed",
        "syncEntryPreference",
        "viewMode",
      ].sort(),
    );
    expect(saved.state.viewMode).toBe("grid");
    expect(saved.state.jobConcurrency).toBe(5);
  });

  it("restores saved preferences", async () => {
    const store = await loadStore({
      state: {
        sidebarCollapsed: true,
        viewMode: "grid",
        pageSize: 250,
        desktopNotifications: false,
        persistShareHistory: true,
        jobConcurrency: 8,
        syncEntryPreference: "object-sync",
        folderSyncListDensity: "compact",
      },
      version: 0,
    });
    expect(store.getState()).toMatchObject({
      sidebarCollapsed: true,
      viewMode: "grid",
      pageSize: 250,
      desktopNotifications: false,
      persistShareHistory: true,
      jobConcurrency: 8,
      syncEntryPreference: "object-sync",
      folderSyncListDensity: "compact",
    });
  });
});
