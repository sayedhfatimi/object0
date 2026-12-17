import { describe, expect, it } from "vitest";
import { COLOR_THEMES } from "./colorThemes";
import { colorThemeCommands, modeCommands } from "./commandPalette";

const NOTE = "Nord has only a dark variant";

describe("colorThemeCommands", () => {
  it("lists every colour theme as an action, marking the current one", () => {
    const commands = colorThemeCommands("nord");
    expect(commands.map((c) => c.label)).toEqual(
      COLOR_THEMES.map((t) => `Colour theme: ${t.name}`),
    );
    expect(commands.map((c) => c.themeId)).toEqual(
      COLOR_THEMES.map((t) => t.id),
    );
    expect(commands.find((c) => c.themeId === "nord")?.hint).toBe("Current");
    expect(commands.filter((c) => c.hint)).toHaveLength(1);
    expect(new Set(commands.map((c) => c.id)).size).toBe(commands.length);
  });
});

describe("modeCommands", () => {
  it("offers the three modes, runnable, when the theme has both variants", () => {
    expect(modeCommands(null)).toEqual([
      {
        id: "theme-system",
        label: "Theme: Follow OS System",
        mode: "system",
        disabled: false,
      },
      {
        id: "theme-light",
        label: "Theme: Light Mode",
        mode: "light",
        disabled: false,
      },
      {
        id: "theme-dark",
        label: "Theme: Dark Mode",
        mode: "dark",
        disabled: false,
      },
    ]);
  });

  it("disables them and carries the note as a note, not a hint", () => {
    for (const command of modeCommands(NOTE)) {
      expect(command.disabled).toBe(true);
      expect(command.note).toBe(NOTE);
      expect("hint" in command).toBe(false);
    }
  });
});
