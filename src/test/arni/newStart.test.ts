import { describe, it, expect } from "vitest";
import { carryOverV1, forgetReset } from "../../lib/arni/carryOver.js";
import { moveIn, startScreen } from "../../lib/arni/hub.js";
import { introCards } from "../../lib/arni/intro.js";
import { keeperTalkDue } from "../../lib/arni/keeperWalk.js";
import { waitingEggs } from "../../lib/arni/nest.js";
import { buddyGuide } from "../../lib/arni/nestKeeper.js";
import { SAVE_KEY, V1_SAVE_KEY, emptySave, hasSave, recordWin, resetSave, type SaveData } from "../../lib/arni/save.js";
import { loadPreviewSave, saveWin, updatePreviewSave } from "../../lib/arni/saveStore.js";
import { V1_LEVEL_IDS } from "../../lib/arni/saveV1.js";
import { tourStep } from "../../lib/arni/tour.js";
import { victoryText } from "../../lib/arni/victory.js";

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

const goal = { goal: true, eggs: false, coins: false, foes: false };
const win = { eggs: [false, false, false], coins: 5, trophies: goal };
const titles = (s: SaveData) => introCards(s).map((c) => c.title);
/** What goHome does on the way in. */
const home = (s: SaveData) => ({ ...moveIn(s), introSeen: true });

/** An Arni 1 save with the first `n` levels beaten; `clutch` of them with all 3 eggs. */
function v1Save(n: number, clutch = 0): string {
  const best: Record<number, unknown> = {};
  for (let i = 0; i < n; i++) best[i] = { eggs: i < clutch ? 3 : 1, coins: 20 + i, trophies: { rex: true, eggs: i < clutch, coins: true } };
  return JSON.stringify({ version: 1, unlocked: Math.min(10, n + 1), best });
}
function device(v1?: string): FakeStorage {
  const s = new FakeStorage();
  if (v1) s.setItem(V1_SAVE_KEY, v1);
  return s;
}

describe("a brand new player starts in the World Hub", () => {
  const fresh = emptySave("w1-1");

  it("sees the story, then the hub: never the old level map", () => {
    expect(startScreen(fresh, true)).toBe("intro");
    expect(startScreen(home(fresh), true)).toBe("hub");
    expect(startScreen(fresh, false)).toBe("select"); // the live game
  });

  it("gets a story of their own: Rex hasn't been beaten yet", () => {
    expect(titles(fresh)).toEqual(["Rex took the eggs!", "Eggs everywhere!", "Bring them home!"]);
    for (const c of introCards(fresh)) {
      expect(`${c.title} ${c.text}`).not.toMatch(/escaped|throne/i);
      expect(c.text.length).toBeLessThanOrEqual(90);
    }
  });

  it("Arni walks to Nana Tess, who points to World 1 (there's nothing to hatch)", () => {
    expect(keeperTalkDue(home(fresh), {})).toBe(true);
    expect(tourStep(home(fresh))).toBe("door");
  });

  it("Nana Tess keeps it to two pages before the first egg: buddies, and how to earn eggs", () => {
    expect(buddyGuide(home(fresh), ["jungle"]).map((p) => p.kind)).toEqual(["intro", "eggs"]);
    const earned = recordWin(home(fresh), "w1-1", win, "w1-2");
    expect(buddyGuide(earned, ["jungle"]).length).toBeGreaterThan(2);
  });
});

describe("the story fits how far the player got", () => {
  it("'Rex escaped!' once Rex has been beaten on his throne; the new story part way", () => {
    let s = emptySave("w1-1");
    for (const id of V1_LEVEL_IDS.slice(0, 9)) s = recordWin(s, id, win, null);
    expect(titles(s)[0]).toBe("Rex took the eggs!");
    expect(titles(recordWin(s, "w2-5", win, null))[0]).toBe("Rex escaped!");
  });

  it("beating Rex for the first time from the hub: he escapes; 'again' is only for a replay", () => {
    const o = { goal: "boss", finale: true, movedIn: true, toHub: true } as const;
    const first = victoryText({ ...o, beaten: false });
    expect(first.title).toBe("You beat Rex!");
    expect(first.blurb).toMatch(/ran out the back/);
    expect(`${first.title} ${first.blurb}`).not.toMatch(/again|once more|for good/);
    expect(victoryText({ ...o, beaten: true }).title).toBe("Rex got away… again!");
  });
});

describe("moving in keeps everything earned in Arni 2", () => {
  it("an All Baddies trophy won before moving in keeps its egg", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", { ...win, trophies: { ...goal, foes: true } }, "w1-2");
    expect(moveIn(s)).toEqual({ ...s, movedIn: true });
  });
});

describe("carrying an Arni 1 save into Arni 2", () => {
  it("beaten levels, unlocks and one egg per level, plus one where all 3 eggs were found", () => {
    const d = device(v1Save(10, 4));
    expect(carryOverV1(d)).toBe(true);
    const s = loadPreviewSave(d);
    for (const id of V1_LEVEL_IDS) {
      expect(s.levels[id].trophies.goal).toBe(true);
      expect(s.levels[id].trophies.foes).toBe(false); // Arni 1 never counted baddies
      expect(s.unlocked).toContain(id);
    }
    expect(s.unlocked).toContain("w3-1");
    expect(waitingEggs(s)).toHaveLength(14);
    expect(s.levels["w1-1"].eggs).toEqual([true, true, true]);
    expect(s.levels["w1-1"].coins).toBe(20);
  });

  it("gives at most 20 eggs", () => {
    const d = device(v1Save(10, 10));
    carryOverV1(d);
    expect(waitingEggs(loadPreviewSave(d))).toHaveLength(20);
  });

  it("gives a flat 100 coins, whatever was collected", () => {
    for (const n of [1, 10]) {
      const d = device(v1Save(n));
      carryOverV1(d);
      expect(loadPreviewSave(d).wallet).toBe(100);
    }
  });

  it("the menu then says Continue, into 'Rex escaped!' and the guided hatch", () => {
    const d = device(v1Save(10));
    carryOverV1(d);
    expect(hasSave(d)).toBe(true);
    const s = loadPreviewSave(d);
    expect(startScreen(s, true)).toBe("intro");
    expect(titles(s)[0]).toBe("Rex escaped!");
    expect(tourStep(home(s))).toBe("nest");
    expect(keeperTalkDue(home(s), {})).toBe(true);
  });

  it("part way: the same start, with an egg per beaten level and the next one unlocked", () => {
    const d = device(v1Save(3));
    carryOverV1(d);
    const s = loadPreviewSave(d);
    expect(waitingEggs(s)).toHaveLength(3);
    expect(s.unlocked).toEqual(["w1-1", "w1-2", "w1-3", "w1-4"]);
    expect(titles(s)[0]).toBe("Rex took the eggs!");
    expect(tourStep(home(s))).toBe("nest");
  });

  it("never changes the Arni 1 save", () => {
    const d = device(v1Save(10, 2));
    carryOverV1(d);
    updatePreviewSave(d, home);
    resetSave(d);
    expect(d.getItem(V1_SAVE_KEY)).toBe(v1Save(10, 2));
  });

  it("happens once, and never over an Arni 2 save", () => {
    const d = device(v1Save(10));
    saveWin(d, true, 0, { eggsFound: [true], coins: 7, trophies: goal });
    const before = d.getItem(SAVE_KEY);
    expect(carryOverV1(d)).toBe(false);
    expect(d.getItem(SAVE_KEY)).toBe(before);
  });

  it("nothing to carry: no save, nothing beaten, or a broken one", () => {
    for (const raw of [undefined, v1Save(0), "{oops", "null", '{"version":1,"unlocked":3,"best":{"0":null,"1":7}}']) {
      const d = device(raw);
      expect(carryOverV1(d), String(raw)).toBe(false);
      expect(hasSave(d)).toBe(false);
    }
  });

  it("survives blocked storage", () => {
    const no = () => {
      throw new Error("blocked");
    };
    expect(carryOverV1({ getItem: no, setItem: no })).toBe(false);
  });

  it("Reset Progress sticks: the old progress doesn't come back on the next launch", () => {
    const d = device(v1Save(10));
    carryOverV1(d);
    resetSave(d);
    expect(carryOverV1(d)).toBe(false);
    expect(hasSave(d)).toBe(false);
  });

  it("the dev panel can start the carry-over again", () => {
    const d = device(v1Save(10));
    carryOverV1(d);
    resetSave(d);
    forgetReset(d);
    expect(carryOverV1(d)).toBe(true);
  });
});
