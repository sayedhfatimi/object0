import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useThemeStore } from "@/stores/useThemeStore";
import { render } from "@/test/render";

const rpcCall = vi.fn();
vi.mock("@/lib/rpc-client", () => ({
  rpcCall: (...args: unknown[]) => rpcCall(...args),
}));

const { ThemeProvider } = await import("./ThemeProvider");

describe("ThemeProvider", () => {
  beforeEach(() => {
    rpcCall.mockReset();
    rpcCall.mockResolvedValue(null);
    useThemeStore.setState({ theme: "system", colorTheme: "valeon" });
  });

  it("sets the native window theme to the mode", async () => {
    await render(<ThemeProvider>x</ThemeProvider>);
    expect(rpcCall).toHaveBeenLastCalledWith("window:set-theme", {
      mode: "system",
    });
    await act(async () => useThemeStore.getState().setTheme("light"));
    expect(rpcCall).toHaveBeenLastCalledWith("window:set-theme", {
      mode: "light",
    });
  });

  it("pins it to a single-variant theme's variant", async () => {
    useThemeStore.setState({ theme: "light", colorTheme: "nord" });
    await render(<ThemeProvider>x</ThemeProvider>);
    expect(rpcCall).toHaveBeenLastCalledWith("window:set-theme", {
      mode: "dark",
    });
  });

  it("follows the OS live in System mode", async () => {
    const listeners = new Set<() => void>();
    let matches = false;
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches,
      media: query,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    })) as unknown as typeof window.matchMedia;
    try {
      await render(<ThemeProvider>x</ThemeProvider>);
      expect(document.documentElement.classList.contains("dark")).toBe(false);
      matches = true;
      await act(async () => {
        for (const fn of listeners) fn();
      });
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    } finally {
      window.matchMedia = original;
    }
  });
});
