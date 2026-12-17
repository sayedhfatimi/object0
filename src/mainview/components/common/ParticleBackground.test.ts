import { describe, expect, it } from "vitest";
import { COLOR_THEMES, getColorTheme } from "@/lib/colorThemes";
import { themeParticleColour } from "./ParticleBackground";

describe("themeParticleColour", () => {
  it("draws Valeon's gold in dark and green in light, as FleetDeck does", () => {
    expect(themeParticleColour("valeon", "dark")).toBe("216, 185, 90");
    expect(themeParticleColour("valeon", "light")).toBe("54, 99, 70");
  });

  it("draws each colour theme's own particle colour for the variant shown", () => {
    for (const theme of COLOR_THEMES) {
      for (const variant of ["light", "dark"] as const) {
        const palette = getColorTheme(theme.id).variants[variant];
        if (!palette) continue;
        expect(
          themeParticleColour(theme.id, variant),
          `${theme.id} ${variant}`,
        ).toBe(palette.particleRgb);
      }
    }
  });
});
