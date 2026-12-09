import { describe, it, expect } from "vitest";
import { endButtons, ENDCARD } from "../../lib/arni/victory.js";

describe("the end screen's buttons", () => {
  it("is Map on the left and the main action on the right; no Play Again", () => {
    expect(endButtons({ next: true, secret: false, toStatue: false })).toEqual([
      { id: "map", label: "Map", main: false },
      { id: "next", label: "Next Level ▶", main: true },
    ]);
  });

  it("follows a secret exit, or leaves the Keep after the Goat King", () => {
    expect(endButtons({ next: true, secret: true, toStatue: false }).map((b) => b.label)).toEqual(["Map", "Follow it ▶"]);
    expect(endButtons({ next: false, secret: false, toStatue: true }).map((b) => b.id)).toEqual(["map", "keepExit"]);
  });

  it("with nowhere to go next, Map is the main (and only) button", () => {
    expect(endButtons({ next: false, secret: false, toStatue: false })).toEqual([{ id: "map", label: "Map", main: true }]);
  });

  it("the main button is always last, and there's exactly one", () => {
    for (const next of [true, false])
      for (const toStatue of [true, false]) {
        const b = endButtons({ next, secret: false, toStatue });
        expect(b.filter((x) => x.main)).toHaveLength(1);
        expect(b[b.length - 1].main).toBe(true);
        expect(b.some((x) => /again/i.test(x.label))).toBe(false);
      }
  });
});

describe("the end card's layout", () => {
  it("leaves as much room under the buttons as the panel's side margin", () => {
    const bottomGap = ENDCARD.height / 2 - (ENDCARD.buttonY + ENDCARD.buttonH / 2);
    const sideGap = (ENDCARD.width - (2 * ENDCARD.buttonW + ENDCARD.buttonGap)) / 2;
    expect(bottomGap).toBeGreaterThanOrEqual(24);
    expect(Math.abs(bottomGap - sideGap)).toBeLessThanOrEqual(8);
  });

  it("keeps the blurb's box between the two pictures", () => {
    const art = ENDCARD.artX - ENDCARD.artHalfW;
    expect(ENDCARD.blurbW / 2).toBeLessThanOrEqual(art - 8);
  });
});
