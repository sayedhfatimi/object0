import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThemeStore } from "@/stores/useThemeStore";
import { useUIStore } from "@/stores/useUIStore";
import { press, render } from "@/test/render";

const rpcCall = vi.fn(() => Promise.resolve(null));
vi.mock("@/lib/rpc-client", () => ({
  rpcCall: (...args: unknown[]) => rpcCall(...(args as [])),
  onEvent: vi.fn(() => () => {}),
}));
vi.mock("./useKeychainStatus", () => ({
  useKeychainStatus: () => ({
    hasStoredPassphrase: false,
    keychainAvailable: true,
    keychainBusy: false,
    keychainMessage: null,
    keychainError: null,
    keychainStatusText: "No passphrase stored",
    keychainBadge: { label: "Off" },
    keychainBadgeClass: "",
    forgetStoredPassphrase: vi.fn(),
  }),
}));

const { SettingsPanel } = await import("./SettingsPanel");

const option = (text: string) =>
  [...document.body.querySelectorAll("[role=option]")].find(
    (o) => o.textContent === text,
  ) as HTMLElement;
const trigger = (name: string) =>
  [...document.body.querySelectorAll("button")].find((b) =>
    (b.getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .some((id) => document.getElementById(id)?.textContent?.trim() === name),
  ) as HTMLButtonElement;

describe("SettingsPanel", () => {
  beforeEach(() => {
    rpcCall.mockClear();
    useThemeStore.setState({ theme: "system", colorTheme: "valeon" });
    useUIStore.setState({ settingsOpen: true, jobConcurrency: 3 });
  });

  it("offers the theme mode and sets the colour theme", async () => {
    await render(<SettingsPanel />);
    expect(
      document.body.querySelector('[aria-label="Theme preference"]'),
    ).toBeTruthy();
    await press(trigger("Colour Theme"));
    await press(option("Dracula"));
    expect(useThemeStore.getState().colorTheme).toBe("dracula");
  });

  it("saves the job concurrency and tells the backend", async () => {
    await render(<SettingsPanel />);
    await press(trigger("Concurrent Jobs"));
    await press(option("5"));
    expect(useUIStore.getState().jobConcurrency).toBe(5);
    expect(rpcCall).toHaveBeenCalledWith("jobs:set-concurrency", {
      concurrency: 5,
    });
  });

  it("opens with focus on Close, as before", async () => {
    await render(<SettingsPanel />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(document.activeElement?.getAttribute("title")).toBe("Close");
  });

  it("closes on Escape", async () => {
    await render(<SettingsPanel />);
    await act(async () => {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(useUIStore.getState().settingsOpen).toBe(false);
  });
});
