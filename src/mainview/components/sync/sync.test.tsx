import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUIStore } from "@/stores";
import { key, mouseClick, press, render } from "@/test/render";

vi.mock("@/lib/rpc-client", () => ({
  rpcCall: vi.fn(() => Promise.resolve([])),
  onEvent: vi.fn(() => () => {}),
}));

const { FolderSyncPanel } = await import("./FolderSyncPanel");
const { SyncTypeChooserDialog } = await import("./SyncTypeChooserDialog");

const dialogs = () => [...document.body.querySelectorAll("[role=dialog]")];
const byText = (text: string, selector = "button") =>
  [...document.body.querySelectorAll(selector)].find(
    (el) => el.textContent?.trim() === text,
  ) as HTMLElement;
const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 60));
  });

describe("FolderSyncPanel", () => {
  beforeEach(() => {
    useUIStore.setState({ folderSyncPanelOpen: true });
  });

  it("stacks the add-rule dialog over the panel; Escape closes only the top one", async () => {
    await render(<FolderSyncPanel />);
    await settle();
    expect(dialogs()).toHaveLength(1);

    await press(byText("Add rule"));
    await settle();
    const top = dialogs().find((d) =>
      d.textContent?.includes("Add Live Folder Sync Rule"),
    );
    expect(top).toBeDefined();
    expect(top?.contains(document.activeElement)).toBe(true);

    await key({ key: "Escape" }, document.activeElement as Element);
    await settle();
    expect(
      dialogs().some((d) => d.textContent?.includes("Add Live Folder Sync")),
    ).toBe(false);
    expect(useUIStore.getState().folderSyncPanelOpen).toBe(true);
    expect(dialogs()[0]?.contains(document.activeElement)).toBe(true);

    // Focus returns to a titled button, whose tooltip (if shown) takes the
    // next Escape before the panel does.
    if (document.querySelector("[role=tooltip]")) {
      await key({ key: "Escape" }, document.activeElement as Element);
      expect(useUIStore.getState().folderSyncPanelOpen).toBe(true);
    }

    await key({ key: "Escape" }, document.activeElement as Element);
    expect(useUIStore.getState().folderSyncPanelOpen).toBe(false);
  });
});

describe("SyncTypeChooserDialog", () => {
  beforeEach(() => {
    useUIStore.setState({
      syncChooserOpen: true,
      syncEntryPreference: null,
      folderSyncPanelOpen: false,
      syncDialogOpen: false,
    });
  });

  it("toggles remember-choice from its text and saves the chosen sync", async () => {
    await render(<SyncTypeChooserDialog />);
    const checkbox = document.querySelector(
      "#remember-choice",
    ) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    await mouseClick(
      byText("Remember this choice for future Sync clicks", "span"),
    );
    expect(checkbox.checked).toBe(true);

    await press(
      [...document.body.querySelectorAll("button")].find((b) =>
        b.textContent?.startsWith("Live Folder Sync"),
      ) as HTMLElement,
    );
    const s = useUIStore.getState();
    expect(s.syncEntryPreference).toBe("live-folder-sync");
    expect(s.syncChooserOpen).toBe(false);
    expect(s.folderSyncPanelOpen).toBe(true);
  });
});
