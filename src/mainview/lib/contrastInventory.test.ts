import { describe, expect, it } from "vitest";
import { contrastRatio } from "./colorThemes";
import { pairRatio } from "./contrastInventory";

describe("pairRatio", () => {
  const decls = {
    "--background": "40 60% 96%",
    "--card": "210 40% 22%",
    "--text": "45 80% 70%",
    "--muted": "0 0% 50%",
  };

  it("composites a translucent surface exactly, as contrastRatio does", () => {
    const ratio = pairRatio(decls, {
      id: "test",
      where: "test",
      text: "--text",
      on: { token: "--card", alpha: 0.92, over: { token: "--background" } },
    });
    expect(ratio).toBeCloseTo(
      contrastRatio("45 80% 70%", "210 40% 22% / 0.92", "40 60% 96%"),
      10,
    );
  });

  it("composites translucent text exactly", () => {
    const ratio = pairRatio(decls, {
      id: "test",
      where: "test",
      text: "--text",
      textAlpha: 0.75,
      on: { token: "--muted" },
    });
    expect(ratio).toBeCloseTo(
      contrastRatio("45 80% 70% / 0.75", "0 0% 50%"),
      10,
    );
  });
});
