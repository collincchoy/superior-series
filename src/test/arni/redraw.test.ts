import { describe, it, expect } from "vitest";
import {
  chaseBodyChanged,
  chaseFrontVisible,
  copyChaseBodyKey,
  copyWaterFillKey,
  newChaseBodyKey,
  newWaterFillKey,
  waterFillChanged,
  waterFillKeyInto,
  FxBudget,
} from "../../lib/arni/redraw.js";

const LEVEL = { width: 50, height: 20 };
const view = (x: number, y: number, w = 960, h = 540) => ({ x, y, right: x + w, bottom: y + h });

describe("water fill redraw", () => {
  it("builds the visible tile window and the surface into a reused key", () => {
    const key = newWaterFillKey();
    const same = waterFillKeyInto(key, LEVEL, view(130, 0), 300);
    expect(same).toBe(key);
    expect(key.empty).toBe(false);
    expect(key.tx0).toBe(Math.floor(130 / 64));
    expect(key.surface).toBe(300);
    expect(key.level).toBe(LEVEL);
  });

  it("is empty when the surface is at or below the bottom of the view", () => {
    const key = waterFillKeyInto(newWaterFillKey(), LEVEL, view(0, 0), 540);
    expect(key.empty).toBe(true);
  });

  it("redraws the first time, then not while nothing moved", () => {
    const drawn = newWaterFillKey();
    const next = waterFillKeyInto(newWaterFillKey(), LEVEL, view(0, 0), 300);
    expect(waterFillChanged(null, next)).toBe(true);
    copyWaterFillKey(drawn, next);
    expect(waterFillChanged(drawn, next)).toBe(false);
  });

  it("does not redraw for a sub-tile camera scroll, but does when the tile window moves", () => {
    const drawn = newWaterFillKey();
    copyWaterFillKey(drawn, waterFillKeyInto(newWaterFillKey(), LEVEL, view(10, 0), 300));
    expect(waterFillChanged(drawn, waterFillKeyInto(newWaterFillKey(), LEVEL, view(20, 0), 300))).toBe(false);
    expect(waterFillChanged(drawn, waterFillKeyInto(newWaterFillKey(), LEVEL, view(70, 0), 300))).toBe(true);
  });

  it("redraws when the surface moves, or the level's tiles were replaced", () => {
    const drawn = newWaterFillKey();
    copyWaterFillKey(drawn, waterFillKeyInto(newWaterFillKey(), LEVEL, view(0, 0), 300));
    expect(waterFillChanged(drawn, waterFillKeyInto(newWaterFillKey(), LEVEL, view(0, 0), 299))).toBe(true);
    expect(waterFillChanged(drawn, waterFillKeyInto(newWaterFillKey(), { ...LEVEL }, view(0, 0), 300))).toBe(true);
  });

  it("an empty key only redraws once it changes to or from non-empty", () => {
    const drawn = waterFillKeyInto(newWaterFillKey(), LEVEL, view(0, 0), 600);
    const still = waterFillKeyInto(newWaterFillKey(), LEVEL, view(5, 0), 700);
    expect(waterFillChanged(drawn, still)).toBe(false);
    const wet = waterFillKeyInto(newWaterFillKey(), LEVEL, view(5, 0), 100);
    expect(waterFillChanged(drawn, wet)).toBe(true);
  });
});

describe("chase redraw", () => {
  it("redraws the body when the front, the view top or the flash changes, not otherwise", () => {
    const drawn = newChaseBodyKey();
    expect(chaseBodyChanged(null, 100, 0, false)).toBe(true);
    copyChaseBodyKey(drawn, 100, 0, false);
    expect(chaseBodyChanged(drawn, 100, 0, false)).toBe(false);
    expect(chaseBodyChanged(drawn, 101, 0, false)).toBe(true);
    expect(chaseBodyChanged(drawn, 100, -4, false)).toBe(true);
    expect(chaseBodyChanged(drawn, 100, 0, true)).toBe(true);
  });

  it("the front is only worth drawing when some of it can be on screen", () => {
    expect(chaseFrontVisible(500, 400)).toBe(true);
    expect(chaseFrontVisible(100, 400)).toBe(false);
    expect(chaseFrontVisible(400 + 960 + 5000, 400)).toBe(true);
    expect(chaseFrontVisible(-5000, 0)).toBe(false);
  });
});

describe("FxBudget", () => {
  const live = (alive: boolean) => ({ alive });
  it("allows up to the cap of live tweens and frees room as they end", () => {
    const b = new FxBudget<{ alive: boolean }>(2, (t) => t.alive);
    const a = live(true);
    const c = live(true);
    expect(b.room()).toBe(true);
    b.add(a);
    expect(b.room()).toBe(true);
    b.add(c);
    expect(b.room()).toBe(false);
    a.alive = false;
    expect(b.room()).toBe(true);
    expect(b.count()).toBe(1);
  });
});
