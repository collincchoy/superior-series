import { describe, it, expect } from "vitest";
import { loadLevelMap, loadPreviewSave, saveWin, updatePreviewSave } from "../../lib/arni/saveStore.js";
import * as v1 from "../../lib/arni/saveV1.js";
import { SAVE_KEY, V1_SAVE_KEY } from "../../lib/arni/save.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const result = (eggsFound: boolean[], coins: number) => ({
  eggsFound,
  coins,
  trophies: { goal: true, eggs: eggsFound.every(Boolean), coins: coins >= 40, foes: false },
});

describe("save store, preview flag off (the live game)", () => {
  it("a win writes exactly what the v1 game wrote, and nothing else", () => {
    const store = new FakeStorage();
    const expected = new FakeStorage();
    saveWin(store, false, 0, result([true, false, true], 12));
    saveWin(store, false, 1, result([false, true, false], 50));
    let s = v1.recordWin(v1.loadSave(expected, LIVE_LEVEL_COUNT), 0, { eggs: 2, coins: 12, trophies: { rex: true, eggs: false, coins: false } });
    s = v1.recordWin(s, 1, { eggs: 1, coins: 50, trophies: { rex: true, eggs: false, coins: true } });
    v1.storeSave(expected, s);
    expect(store.getItem(V1_SAVE_KEY)).toBe(expected.getItem(V1_SAVE_KEY));
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });

  it("the level map shows only v1's ten levels (Arni 2's worlds stay hidden)", () => {
    expect(LEVELS.length).toBeGreaterThan(LIVE_LEVEL_COUNT);
    expect(loadLevelMap(new FakeStorage(), false)).toHaveLength(LIVE_LEVEL_COUNT);
    expect(loadLevelMap(new FakeStorage(), true)).toHaveLength(LEVELS.length);
  });

  it("the level map reads the v1 save", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, result([true, true, true], 45));
    const map = loadLevelMap(store, false);
    expect(map.map((m) => m.unlocked).slice(0, 3)).toEqual([true, true, false]);
    expect(map[0].trophies).toEqual({ goal: true, eggs: true, coins: true, foes: false });
    expect(map[1].trophies).toBeUndefined();
    expect(store.getItem(SAVE_KEY)).toBeNull();
  });
});

describe("save store, preview flag on", () => {
  it("a win goes to the v2 save and leaves the v1 save alone", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, result([true, false, false], 10));
    const before = store.getItem(V1_SAVE_KEY);
    saveWin(store, true, 1, result([false, false, true], 20));
    expect(store.getItem(V1_SAVE_KEY)).toBe(before);
    const v2 = JSON.parse(store.getItem(SAVE_KEY)!);
    expect(v2.levels["w1-2"].eggs).toEqual([false, false, true]);
    expect(v2.unlocked).toContain("w1-3");
  });

  it("the level map reads the v2 save, which starts fresh whatever the live save holds", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, result([true, true, true], 45));
    expect(loadLevelMap(store, true).map((m) => m.unlocked).slice(0, 2)).toEqual([true, false]);
    saveWin(store, true, 0, result([true, false, false], 3));
    const map = loadLevelMap(store, true);
    expect(map[1].unlocked).toBe(true);
    expect(map[0].trophies).toEqual({ goal: true, eggs: false, coins: false, foes: false });
  });

  it("updates the v2 save only (moving into the World Hub never touches the live save)", () => {
    const store = new FakeStorage();
    saveWin(store, false, 0, result([true, false, false], 10));
    const before = store.getItem(V1_SAVE_KEY);
    updatePreviewSave(store, (s) => ({ ...s, movedIn: true }));
    expect(loadPreviewSave(store).movedIn).toBe(true);
    expect(store.getItem(V1_SAVE_KEY)).toBe(before);
  });
});
