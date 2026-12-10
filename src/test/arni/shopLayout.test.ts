import { describe, expect, it } from "vitest";
import { emptySave, type SaveData } from "../../lib/arni/save";
import { SHOP_ITEMS, shopStock, type ShopKind } from "../../lib/arni/shop";
import { shopCardLayout, shopTabLayout, SHOP_CARD_MAX_W, SHOP_PANEL_W, SHOP_TABS } from "../../lib/arni/shopLayout";
import { goatKingBeaten } from "../../lib/arni/goatRewards";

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

describe("the shop's tabs", () => {
  it("has a tab for every kind of item, and each tab has something to show", () => {
    const kinds = new Set<ShopKind>(SHOP_ITEMS.map((i) => i.kind));
    for (const k of kinds) expect(SHOP_TABS.map((t) => t.kind), k).toContain(k);
    for (const t of SHOP_TABS) expect(SHOP_ITEMS.filter((i) => i.kind === t.kind).length, t.label).toBeGreaterThan(0);
  });

  for (const n of [4, 5, 6, 7, 8]) {
    it(`fit ${n} tabs inside the panel without overlap`, () => {
      const { tabW, xs } = shopTabLayout(n, 0);
      const half = SHOP_PANEL_W / 2;
      expect(xs).toHaveLength(n);
      xs.forEach((x, i) => {
        expect(x - tabW / 2).toBeGreaterThanOrEqual(-half + 20);
        expect(x + tabW / 2).toBeLessThanOrEqual(half - 20);
        if (i > 0) expect(x - xs[i - 1]).toBeGreaterThan(tabW);
      });
      expect(tabW).toBeLessThanOrEqual(214);
      expect(tabW).toBeGreaterThanOrEqual(100);
    });
  }

  it("keeps the old 230 px spacing while the tabs fit", () => {
    expect(shopTabLayout(4, 640).xs).toEqual([295, 525, 755, 985]);
  });

  it("every tab's cards fit the panel, even with every set prize earned and the goat horns unlocked", () => {
    const babiesDone: SaveData = { ...emptySave("w1-1"), levels: { "w3b-4": { eggs: [], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } } } };
    expect(goatKingBeaten(babiesDone)).toBe(true);
    const all = [...SHOP_ITEMS].map((i) => i.id);
    for (const t of SHOP_TABS) {
      const n = SHOP_ITEMS.filter((i) => i.kind === t.kind).length;
      const stock = shopStock(babiesDone).filter((i) => i.kind === t.kind).length;
      expect(stock).toBeLessThanOrEqual(n);
      const { cellW, xs } = shopCardLayout(n, 0);
      expect(cellW, t.label).toBeGreaterThanOrEqual(100);
      xs.forEach((x) => {
        expect(x - (cellW - 16) / 2, t.label).toBeGreaterThanOrEqual(-SHOP_PANEL_W / 2 + 20);
        expect(x + (cellW - 16) / 2, t.label).toBeLessThanOrEqual(SHOP_PANEL_W / 2 - 20);
      });
    }
    expect(all.length).toBeGreaterThan(20);
  });
});
