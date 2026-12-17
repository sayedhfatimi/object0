import { beforeEach, describe, expect, it } from "vitest";
import { useThemeStore } from "@/stores/useThemeStore";
import { press, render } from "@/test/render";
import { ThemeModeGroup } from "./ThemeModeGroup";

const button = (container: HTMLElement, label: string) =>
  [...container.querySelectorAll("button")].find(
    (b) =>
      b.textContent === label ||
      b.getAttribute("aria-label") === `${label} theme`,
  ) as HTMLButtonElement;

describe("ThemeModeGroup", () => {
  beforeEach(() => {
    useThemeStore.setState({ theme: "system", colorTheme: "valeon" });
  });

  it("shows the chosen mode and sets the one pressed", async () => {
    const { container } = await render(<ThemeModeGroup />);
    expect(button(container, "System").hasAttribute("data-selected")).toBe(
      true,
    );
    await press(button(container, "Light"));
    expect(useThemeStore.getState().theme).toBe("light");
    await press(button(container, "Dark"));
    expect(useThemeStore.getState().theme).toBe("dark");
  });

  it("is disabled with FleetDeck's note under a single-variant theme", async () => {
    useThemeStore.setState({ colorTheme: "nord" });
    const { container } = await render(<ThemeModeGroup />);
    expect(button(container, "Light").disabled).toBe(true);
    expect(button(container, "Dark").disabled).toBe(true);
    expect(button(container, "System").disabled).toBe(true);
    expect(container.textContent).toContain("Nord has only a dark variant");
  });

  it("draws icons only, named for screen readers, when compact", async () => {
    const { container } = await render(<ThemeModeGroup compact />);
    expect(button(container, "Dark")).toBeTruthy();
    expect(container.textContent).toBe("");
  });
});
