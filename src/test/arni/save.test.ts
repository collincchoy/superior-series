import { describe, it, expect } from "vitest";
import {
  emptySave,
  eggsRescued,
  isUnlocked,
  loadSave,
  migrateV1,
  recordWin,
  storeSave,
  SAVE_KEY,
  V1_SAVE_KEY,
  type LevelResult,
  type SaveData,
} from "../../lib/arni/save.js";

class FakeStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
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

describe("v1 → v2 migration", () => {
  const v1 = {
    version: 1,
    unlocked: 3,
    best: {
      0: { eggs: 3, coins: 45, trophies: { rex: true, eggs: true, coins: true } },
      1: { eggs: 1, coins: 12, trophies: { rex: true, eggs: false, coins: false } },
    },
  };

  it("maps level indexes to ids and keeps unlocks", () => {
    const s = migrateV1(v1, IDS);
    expect(s.unlocked).toEqual(["w1-1", "w1-2", "w1-3"]);
    expect(Object.keys(s.levels).sort()).toEqual(["w1-1", "w1-2"]);
  });

  it("turns egg counts into rescued eggs (the first N)", () => {
    const s = migrateV1(v1, IDS);
    expect(s.levels["w1-1"].eggs).toEqual([true, true, true]);
    expect(s.levels["w1-2"].eggs).toEqual([true, false, false]);
  });

  it("starts the wallet with every best coin score so far", () => {
    expect(migrateV1(v1, IDS).wallet).toBe(57);
  });

  it("keeps trophies and best coins", () => {
    const s = migrateV1(v1, IDS);
    expect(s.levels["w1-1"].coins).toBe(45);
    expect(s.levels["w1-2"].trophies).toEqual({ goal: true, eggs: false, coins: false });
  });

  it("is used automatically when there's no v2 save yet", () => {
    const store = new FakeStorage();
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    expect(loadSave(store, IDS)).toEqual(migrateV1(v1, IDS));
  });

  it("keeps the v2 save's own progress once one exists", () => {
    const store = new FakeStorage();
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    const s2: SaveData = { ...migrateV1(v1, IDS), wallet: 3, purchases: ["hat-crown"] };
    storeSave(store, s2);
    const loaded = loadSave(store, IDS);
    expect(loaded.wallet).toBe(3);
    expect(loaded.purchases).toEqual(["hat-crown"]);
  });

  it("catches a v2 save up with v1 progress made since (e.g. played without the preview flag)", () => {
    const store = new FakeStorage();
    // Preview was tried early: v2 only knows level 1.
    storeSave(store, recordWin(emptySave("w1-1"), "w1-1", win([true, false, false], 5), "w1-2"));
    // Then the kids kept playing the live game, which only updates v1.
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    const s = loadSave(store, IDS);
    expect(s.unlocked).toEqual(["w1-1", "w1-2", "w1-3"]);
    expect(s.levels["w1-1"].eggs).toEqual([true, true, true]);
    expect(s.levels["w1-1"].coins).toBe(45);
    expect(s.levels["w1-2"].eggs).toEqual([true, false, false]);
    expect(s.levels["w1-2"].trophies.goal).toBe(true);
  });

  it("catching up never claims more eggs than either save has proof of", () => {
    const store = new FakeStorage();
    // Preview run found egg #3 on level 1.
    storeSave(store, recordWin(emptySave("w1-1"), "w1-1", win([false, false, true], 5), "w1-2"));
    // A live run then found 1 egg there (v1 doesn't know which).
    store.setItem(V1_SAVE_KEY, JSON.stringify({ version: 1, unlocked: 2, best: { 0: { eggs: 1, coins: 5, trophies: { rex: true, eggs: false, coins: false } } } }));
    expect(loadSave(store, IDS).levels["w1-1"].eggs).toEqual([false, false, true]);
    // Two eggs in live play: at least 2 were found, so one more counts.
    store.setItem(V1_SAVE_KEY, JSON.stringify({ version: 1, unlocked: 2, best: { 0: { eggs: 2, coins: 5, trophies: { rex: true, eggs: false, coins: false } } } }));
    expect(loadSave(store, IDS).levels["w1-1"].eggs).toEqual([true, false, true]);
  });

  it("catching up never loses v2 progress or double-counts the wallet", () => {
    const store = new FakeStorage();
    let s2 = migrateV1(v1, IDS);
    s2 = recordWin(s2, "w1-2", win([false, false, true], 30), "w1-3");
    storeSave(store, s2);
    store.setItem(V1_SAVE_KEY, JSON.stringify(v1));
    const once = loadSave(store, IDS);
    expect(once.levels["w1-2"].eggs).toEqual([true, false, true]);
    expect(once.levels["w1-2"].coins).toBe(30);
    expect(once.wallet).toBe(s2.wallet);
    storeSave(store, once);
    expect(loadSave(store, IDS)).toEqual(once);
  });

  it("clamps a tampered unlock count and ignores unknown levels", () => {
    const s = migrateV1({ version: 1, unlocked: 99, best: { 7: { eggs: 2, coins: 5, trophies: { rex: true, eggs: false, coins: false } } } }, IDS);
    expect(s.unlocked).toEqual(["w1-1", "w1-2", "w1-3"]);
    expect(s.levels).toEqual({});
    expect(s.wallet).toBe(0);
  });

  it("maps v1 levels by their frozen v1 order, not today's level list", () => {
    // A level inserted between w1-1 and w1-2 must not shift v1 progress.
    const s = migrateV1(v1, ["w1-1", "w1-1b", "w1-2", "w1-3"]);
    expect(s.levels["w1-2"].coins).toBe(12);
    expect(s.levels["w1-1b"]).toBeUndefined();
  });

  it("treats a corrupt v1 save as a fresh start", () => {
    const store = new FakeStorage();
    store.setItem(V1_SAVE_KEY, "garbage");
    expect(loadSave(store, IDS)).toEqual(emptySave("w1-1"));
  });
});
