import { describe, expect, it } from "vitest";
import { shopCardLayout, SHOP_CARD_MAX_W, SHOP_PANEL_W } from "../../lib/arni/shopLayout";

describe("shopCardLayout", () => {
  for (let n = 1; n <= 8; n++) {
    it(`fits ${n} card(s) inside the panel without overlap`, () => {
      const { cellW, xs } = shopCardLayout(n, 0);
      expect(xs).toHaveLength(n);
      const half = SHOP_PANEL_W / 2;
      const cardW = cellW - 16;
      xs.forEach((x, i) => {
        expect(x - cardW / 2).toBeGreaterThanOrEqual(-half + 20);
        expect(x + cardW / 2).toBeLessThanOrEqual(half - 20);
        if (i > 0) expect(x - xs[i - 1]).toBeGreaterThanOrEqual(cellW - 0.001);
      });
      expect(cellW).toBeLessThanOrEqual(SHOP_CARD_MAX_W);
      expect(cellW).toBeGreaterThanOrEqual(100);
    });
  }
  it("keeps the normal 184 px spacing up to 5 cards, centred on cx", () => {
    expect(shopCardLayout(5, 640).cellW).toBe(184);
    expect(shopCardLayout(3, 640).xs).toEqual([456, 640, 824]);
  });
  it("shrinks for 6 cards", () => {
    expect(shopCardLayout(6, 640).cellW).toBeLessThan(184);
  });
  it("handles 0 cards", () => {
    expect(shopCardLayout(0, 640).xs).toEqual([]);
  });
});
