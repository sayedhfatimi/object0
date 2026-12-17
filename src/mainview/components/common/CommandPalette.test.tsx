import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThemeStore } from "@/stores/useThemeStore";
import { key, render } from "@/test/render";

vi.mock("@/lib/rpc-client", () => ({
  rpcCall: vi.fn(() => Promise.resolve(null)),
  onEvent: vi.fn(() => () => {}),
}));

const { CommandPalette } = await import("./CommandPalette");

const item = (label: string) =>
  [...document.body.querySelectorAll("[cmdk-item]")].find((el) =>
    el.textContent?.includes(label),
  ) as HTMLElement | undefined;

async function open() {
  await render(<CommandPalette />);
  await key({ key: "k", ctrlKey: true });
}

describe("CommandPalette", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView ??= () => {};
    useThemeStore.setState({ theme: "system", colorTheme: "valeon" });
  });

  it("opens on Ctrl+K with the search box focused", async () => {
    await open();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(document.activeElement?.getAttribute("cmdk-input")).toBe("");
  });

  it("sets the theme mode and the colour theme", async () => {
    await open();
    expect(item("Theme: Follow OS System")?.textContent).toContain("Current");
    await act(async () => item("Theme: Light Mode")?.click());
    expect(useThemeStore.getState().theme).toBe("light");

    await key({ key: "k", ctrlKey: true });
    await act(async () => item("Colour theme: Dracula")?.click());
    expect(useThemeStore.getState().colorTheme).toBe("dracula");
  });

  it("disables the mode commands, with the note, under a single-variant theme", async () => {
    useThemeStore.setState({ colorTheme: "nord" });
    await open();
    const light = item("Theme: Light Mode");
    expect(light?.getAttribute("aria-disabled")).toBe("true");
    expect(light?.textContent).toContain("Nord has only a dark variant");
    await act(async () => light?.click());
    expect(useThemeStore.getState().theme).toBe("system");
  });
});
