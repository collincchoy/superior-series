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
import { areaProgress, hatchedBabies, waitingEggs } from "../../lib/arni/nest.js";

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

const win = (eggs: boolean[], coins: number, foes = false): LevelResult => ({
  eggs,
  coins,
  trophies: { goal: true, eggs: eggs.every(Boolean), coins: coins >= 40, foes },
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
  });

  it("counts babies rescued by accolade eggs earned, not level eggs picked up", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, true, false], 10), "w1-2");
    expect(eggsRescued(s)).toBe(1); // the goal
    s = recordWin(s, "w1-1", win([true, true, true], 10, true), "w1-2");
    expect(eggsRescued(s)).toBe(3); // goal, clutch, enemies
    s = recordWin(s, "w3b-4", win([], 0, true), null);
    expect(eggsRescued(s)).toBe(3); // the Goat King's throne awards none
  });

  it("keeps the best coins and any trophy ever earned per level", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, true, true], 10), "w1-2");
    s = recordWin(s, "w1-1", win([false, false, false], 50), "w1-2");
    expect(s.levels["w1-1"].coins).toBe(50);
    expect(s.levels["w1-1"].trophies).toEqual({ goal: true, eggs: true, coins: true, foes: false });
  });

  it("keeps the foes trophy once earned, and reads it back", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win([false, false, false], 0, true), "w1-2");
    s = recordWin(s, "w1-1", win([false, false, false], 0, false), "w1-2");
    expect(s.levels["w1-1"].trophies.foes).toBe(true);
    const mem = new FakeStorage();
    storeSave(mem, s);
    expect(loadSave(mem, ["w1-1", "w1-2"]).levels["w1-1"].trophies.foes).toBe(true);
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

  it("remembers moving into the World Hub (off for a new or old save)", () => {
    const store = new FakeStorage();
    expect(emptySave("w1-1").movedIn).toBe(false);
    storeSave(store, { ...emptySave("w1-1"), movedIn: true });
    expect(loadSave(store, IDS).movedIn).toBe(true);
    store.setItem(SAVE_KEY, JSON.stringify({ version: 2, unlocked: ["w1-1"], movedIn: "yes" }));
    expect(loadSave(store, IDS).movedIn).toBe(false);
  });

  it("remembers which baby hatched from which accolade egg, dropping anything that doesn't fit", () => {
    const store = new FakeStorage();
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, true, true], 0), "w1-2");
    expect(s.hatched).toEqual({});
    s = { ...s, hatched: { "w1-1#goal": "pip" } };
    storeSave(store, s);
    expect(loadSave(store, IDS).hatched).toEqual({ "w1-1#goal": "pip" });

    const raw = JSON.parse(store.getItem(SAVE_KEY)!);
    raw.hatched = {
      "w1-1#goal": "pip",
      "w1-1#clutch": "pip", // the same baby twice: keep the first
      "w9-9#goal": "mango", // no such level
      "w1-3#goal": "mango", // never beaten
      "w1-2#x": "mango", // not an egg key
      "w1-2#Goal": "mango", // not how keys are written
      "w1-1#enemies": 7, // not a baby id
    };
    raw.levels["w1-2"] = { eggs: [true, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false } };
    raw.hatched["w1-2#goal"] = "beep"; // a factory baby can't come out of a jungle egg
    raw.hatched["w1-2#clutch"] = "rocco"; // the Golden Egg's baby isn't in a level egg
    store.setItem(SAVE_KEY, JSON.stringify(raw));
    expect(loadSave(store, IDS).hatched).toEqual({ "w1-1#goal": "pip" });
    raw.hatched = { "w1-1#goal": "no-such-baby" };
    store.setItem(SAVE_KEY, JSON.stringify(raw));
    expect(loadSave(store, IDS).hatched).toEqual({});
  });

  it("the Goat King's throne has no eggs to hatch", () => {
    const store = new FakeStorage();
    const s = recordWin(emptySave("w1-1"), "w3b-4", win([], 0, true), null);
    storeSave(store, { ...s, hatched: { "w3b-4#goal": "bleat" } });
    expect(loadSave(store, ["w1-1", "w3b-4"]).hatched).toEqual({});
  });

  describe("converting a save from before the accolades", () => {
    const old = (trophies: { goal: boolean; eggs: boolean; foes: boolean }, hatched: Record<string, string>) => {
      const store = new FakeStorage();
      const s = recordWin(emptySave("w1-1"), "w1-2", { eggs: [true, true, true], coins: 0, trophies: { ...trophies, coins: false } }, null);
      storeSave(store, { ...s, hatched });
      return loadSave(store, IDS);
    };

    it("re-keys a level's old hatches onto its earned accolades: goal, then clutch, then enemies", () => {
      const s = old({ goal: true, eggs: true, foes: true }, { "w1-2#2": "mango", "w1-2#0": "pip", "w1-2#1": "zigzag" });
      expect(s.hatched).toEqual({ "w1-2#goal": "pip", "w1-2#clutch": "zigzag", "w1-2#enemies": "mango" });
      expect(waitingEggs(s)).toEqual([]);
    });

    it("fills earned accolades not hatched yet, skipping ones that already are", () => {
      const s = old({ goal: true, eggs: true, foes: false }, { "w1-2#goal": "nibbles", "w1-2#1": "pip" });
      expect(s.hatched).toEqual({ "w1-2#goal": "nibbles", "w1-2#clutch": "pip" });
    });

    it("never loses a baby: leftover old hatches keep their old key and still count", () => {
      const s = old({ goal: true, eggs: false, foes: false }, { "w1-2#0": "pip", "w1-2#1": "mango", "w1-2#2": "zigzag" });
      expect(s.hatched).toEqual({ "w1-2#goal": "pip", "w1-2#1": "mango", "w1-2#2": "zigzag" });
      expect(waitingEggs(s)).toEqual([]);
      expect(eggsRescued(s)).toBe(3);
      expect(areaProgress(s, "jungle").hatched).toBe(3);
      expect(hatchedBabies(s).map((b) => b.id)).toEqual(["pip", "mango", "zigzag"]);
    });

    it("a leftover old hatch becomes the next accolade earned there, instead of a new egg", () => {
      let s = old({ goal: true, eggs: false, foes: false }, { "w1-2#0": "pip", "w1-2#2": "zigzag" });
      s = recordWin(s, "w1-2", win([true, true, true], 0), null);
      expect(s.hatched).toEqual({ "w1-2#goal": "pip", "w1-2#clutch": "zigzag" });
      expect(waitingEggs(s)).toEqual([]);
      s = recordWin(s, "w1-2", win([false, false, false], 0, true), null);
      expect(waitingEggs(s)).toEqual(["w1-2#enemies"]);
    });

    it("drops old keys that never could have been eggs", () => {
      const s = old({ goal: true, eggs: false, foes: false }, { "w1-2#01": "pip", "w1-2#3": "mango", "w1-3#0": "zigzag" });
      expect(s.hatched).toEqual({});
    });

    it("keeps a buddy that hatched from a leftover old egg", () => {
      const store = new FakeStorage();
      const s = recordWin(emptySave("w1-1"), "w1-2", win([true, false, false], 0), null);
      storeSave(store, { ...s, hatched: { "w1-2#0": "pip", "w1-2#1": "mango" }, buddy: "mango" });
      expect(loadSave(store, IDS).buddy).toBe("mango");
    });
  });

  it("keeps the buddy only if it's a hatched baby", () => {
    const store = new FakeStorage();
    let s = recordWin(emptySave("w1-1"), "w1-1", win([true, false, false], 0), "w1-2");
    s = { ...s, hatched: { "w1-1#goal": "pip" }, buddy: "pip" };
    storeSave(store, s);
    expect(loadSave(store, IDS).buddy).toBe("pip");
    storeSave(store, { ...s, buddy: "mango" });
    expect(loadSave(store, IDS).buddy).toBeNull();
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
