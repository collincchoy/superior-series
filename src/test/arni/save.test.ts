import { describe, it, expect } from "vitest";
import {
  emptySave,
  eggsRescued,
  isUnlocked,
  loadSave,
  recordWin,
  resetSave,
  storeSave,
  SAVE_KEY,
  V1_SAVE_KEY,
  type LevelResult,
} from "../../lib/arni/save.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

const IDS = ["w1-1", "w1-2", "w1-3"] as const;

const win = (eggs: boolean[], coins: number): LevelResult => ({
  eggs,
  coins,
  trophies: { goal: true, eggs: eggs.every(Boolean), coins: coins >= 40 },
});

describe("save data", () => {
  it("starts with only the first level unlocked and an empty wallet", () => {
    const s = emptySave("w1-1");
    expect(isUnlocked(s, "w1-1")).toBe(true);
    expect(isUnlocked(s, "w1-2")).toBe(false);
    expect(s.wallet).toBe(0);
  });

  it("beating a level unlocks the next one", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win([true, false, false], 10), "w1-2");
    expect(isUnlocked(s, "w1-2")).toBe(true);
    expect(isUnlocked(s, "w1-3")).toBe(false);
  });

  it("replaying an earlier level doesn't re-lock later ones", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([false, false, false], 10), "w1-2");
    s = recordWin(s, "w1-2", win([false, false, false], 10), "w1-3");
    s = recordWin(s, "w1-1", win([false, false, false], 0), "w1-2");
    expect(isUnlocked(s, "w1-3")).toBe(true);
  });

  it("remembers each egg ever rescued, across runs", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, false, false], 10), "w1-2");
    s = recordWin(s, "w1-1", win([false, false, true], 10), "w1-2");
    expect(s.levels["w1-1"].eggs).toEqual([true, false, true]);
    expect(eggsRescued(s)).toBe(2);
  });

  it("keeps the best coins and any trophy ever earned per level", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, true, true], 10), "w1-2");
    s = recordWin(s, "w1-1", win([false, false, false], 50), "w1-2");
    expect(s.levels["w1-1"].coins).toBe(50);
    expect(s.levels["w1-1"].trophies).toEqual({ goal: true, eggs: true, coins: true });
  });

  it("banks every win's coins in the wallet, replays included", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([false, false, false], 10), "w1-2");
    s = recordWin(s, "w1-1", win([false, false, false], 7), "w1-2");
    expect(s.wallet).toBe(17);
  });

  it("winning the last level unlocks nothing new", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win([false, false, false], 1), null);
    expect(s.unlocked).toEqual(["w1-1"]);
  });

  it("round-trips through storage", () => {
    const store = new FakeStorage();
    const s = recordWin(emptySave("w1-1"), "w1-1", win([false, true, false], 12), "w1-2");
    storeSave(store, s);
    expect(loadSave(store, IDS)).toEqual(s);
  });

  it("falls back to a fresh save on missing or corrupt data", () => {
    const store = new FakeStorage();
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
    store.setItem(SAVE_KEY, "{not json");
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
    store.setItem(SAVE_KEY, JSON.stringify({ version: 999, unlocked: ["w1-2"] }));
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
  });

  it("never overwrites a save from a newer version of the game; it's backed up first", () => {
    const store = new FakeStorage();
    const newer = JSON.stringify({ version: 3, somethingNew: true });
    store.setItem(SAVE_KEY, newer);
    const s = loadSave(store, IDS);
    expect(s).toEqual(emptySave("w1-1"));
    storeSave(store, s);
    expect(store.getItem(SAVE_KEY + "-backup-v3")).toBe(newer);
  });

  it("reads a goal trophy saved under the old name (rex)", () => {
    const store = new FakeStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 2, unlocked: ["w1-1"], levels: { "w1-1": { eggs: [], coins: 1, trophies: { rex: true, eggs: false, coins: false } } } }));
    expect(loadSave(store, IDS).levels["w1-1"].trophies.goal).toBe(true);
  });

  it("drops unknown level ids and fills in missing fields", () => {
    const store = new FakeStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 2, unlocked: ["w1-1", "w9-9"], levels: {}, wallet: 5 }));
    const s = loadSave(store, IDS);
    expect(s.unlocked).toEqual(["w1-1"]);
    expect(s.wallet).toBe(5);
    expect(s.goatModeOn).toBe(false);
    expect(s.purchases).toEqual([]);
  });

  it("never loses the first level, even from a tampered save", () => {
    const store = new FakeStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ version: 2, unlocked: [], levels: {}, wallet: -40 }));
    const s = loadSave(store, IDS);
    expect(isUnlocked(s, "w1-1")).toBe(true);
    expect(s.wallet).toBe(0);
  });

  it("writes only the v2 key, leaving an old v1 save untouched", () => {
    const store = new FakeStorage();
    const v1 = JSON.stringify({ version: 1, unlocked: 2, best: {} });
    store.setItem(V1_SAVE_KEY, v1);
    storeSave(store, emptySave("w1-1"));
    expect(store.getItem(V1_SAVE_KEY)).toBe(v1);
    expect(store.getItem(SAVE_KEY)).not.toBeNull();
  });

  it("survives storage that throws (e.g. private browsing)", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(loadSave(broken, IDS)).toEqual(emptySave("w1-1"));
    expect(() => storeSave(broken, emptySave("w1-1"))).not.toThrow();
  });
});

describe("kept apart from the live (v1) save", () => {
  const v1 = {
    version: 1,
    unlocked: 3,
    best: { 0: { eggs: 3, coins: 45, trophies: { rex: true, eggs: true, coins: true } } },
  };

  it("ignores an existing v1 save: preview starts fresh", () => {
    const store = new FakeStorage();
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
  });

  it("v1 progress made later never changes the v2 save", () => {
    const store = new FakeStorage();
    const s2 = recordWin(emptySave("w1-1"), "w1-1", win([false, false, true], 5), "w1-2");
    storeSave(store, s2);
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    expect(loadSave(store, IDS)).toEqual(s2);
  });
});

describe("resetting the preview save", () => {
  it("wipes the v2 save back to a fresh start and leaves the live save alone", () => {
    const store = new FakeStorage();
    const live = JSON.stringify({ version: 1, unlocked: 4, best: {} });
    store.setItem(V1_SAVE_KEY, live);
    storeSave(store, recordWin(emptySave("w1-1"), "w1-1", win([true, true, true], 50), "w1-2"));
    resetSave(store);
    expect(store.getItem(SAVE_KEY)).toBeNull();
    expect(store.getItem(V1_SAVE_KEY)).toBe(live);
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
  });

  it("doesn't throw when storage is blocked", () => {
    const broken = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => resetSave(broken)).not.toThrow();
  });
});
