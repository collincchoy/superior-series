import { describe, it, expect } from "vitest";
import {
  areaForLevel,
  areaProgress,
  eggKey,
  hatchNext,
  hatchTimeline,
  nestCrowd,
  offerHatchAll,
  setCounter,
  waitingEggs,
} from "../../lib/arni/nest.js";
import { AREA_EGG_COUNT, babiesIn, babyById } from "../../lib/arni/babies.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { CHIRPS } from "../../lib/arni/audio/sfx.js";
import { SFX } from "../../lib/arni/audio/sfx.js";

const winWith = (eggs: boolean[], t: { eggs?: boolean; foes?: boolean } = {}) => ({
  eggs,
  coins: 0,
  trophies: { goal: true, eggs: !!t.eggs, coins: false, foes: !!t.foes },
});
const ALL = [true, true, true];
/** Every accolade: the goal, all 3 eggs in one run, every baddie. */
const EVERY = { eggs: true, foes: true };

function rescueAll(s: SaveData, ids: readonly string[]): SaveData {
  return ids.reduce((acc, id) => recordWin(acc, id, winWith(ALL, EVERY), null), s);
}
const JUNGLE_IDS = ["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"];

describe("eggs come home to the nest", () => {
  it("names each egg by its level and accolade", () => {
    expect(eggKey("w1-2", "clutch")).toBe("w1-2#clutch");
  });

  it("knows which area's babies a level's eggs hold", () => {
    expect(areaForLevel("w1-3")).toBe("jungle");
    expect(areaForLevel("w2-5")).toBe("factory");
  });

  it("the v1 worlds award exactly one egg per baby of their area", () => {
    for (const [world, area] of [
      ["1", "jungle"],
      ["2", "factory"],
    ] as const) {
      const eggs = LEVELS.filter((l) => l.world === world).reduce((n, l) => n + parseLevel(l.rows).spawns.filter((s) => s.kind === "egg").length, 0);
      expect(eggs, area).toBe(AREA_EGG_COUNT[area]);
    }
  });

  it("each earned accolade is an egg waiting in the nest, in play order (goal, clutch, enemies)", () => {
    expect(waitingEggs(emptySave("w1-1"))).toEqual([]);
    let s = recordWin(emptySave("w1-1"), "w1-2", winWith([false, true, false], { foes: true }), null);
    s = recordWin(s, "w1-1", winWith(ALL, { eggs: true }), null);
    expect(waitingEggs(s)).toEqual(["w1-1#goal", "w1-1#clutch", "w1-2#goal", "w1-2#enemies"]);
  });

  it("picking up a level egg doesn't make a hatchable egg on its own: the clutch needs all 3 in one run", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", winWith([true, true, false]), null);
    s = recordWin(s, "w1-1", winWith([false, false, true]), null);
    expect(s.levels["w1-1"].eggs).toEqual(ALL); // every egg found, over two runs
    expect(waitingEggs(s)).toEqual(["w1-1#goal"]);
  });

  it("the Goat King's throne awards no eggs", () => {
    const s = recordWin(emptySave("w1-1"), "w3b-4", winWith([], EVERY), null);
    expect(waitingEggs(s)).toEqual([]);
  });
});

describe("hatching", () => {
  it("hatches the first waiting egg into a baby drawn from its area", () => {
    const s = rescueAll(emptySave("w1-1"), ["w2-1"]);
    const out = hatchNext(s, 0.5)!;
    expect(out.eggKey).toBe("w2-1#goal");
    expect(out.baby.rarity).toBe("common");
    expect(out.baby.area).toBe("factory");
    expect(out.save.hatched).toEqual({ "w2-1#goal": out.baby.id });
    expect(waitingEggs(out.save)).toEqual(["w2-1#clutch", "w2-1#enemies"]);
  });

  it("an egg that can't hatch never blocks the eggs behind it", () => {
    // Every jungle baby already hatched (e.g. old hatches kept from before the accolades).
    let s = rescueAll(emptySave("w1-1"), ["w1-1", "w2-1"]);
    const hatched: Record<string, string> = {};
    babiesIn("jungle").forEach((b, i) => (hatched[`old-${i}`] = b.id));
    s = { ...s, hatched };
    expect(waitingEggs(s)[0]).toBe("w1-1#goal");
    const out = hatchNext(s, 0.5)!;
    expect(out.eggKey).toBe("w2-1#goal");
    expect(out.baby.area).toBe("factory");
  });

  it("nothing to hatch: null", () => {
    expect(hatchNext(emptySave("w1-1"), 0.5)).toBeNull();
  });

  it("hatching all of an area's accolade eggs completes its set, with no repeats", () => {
    let s = rescueAll(emptySave("w1-1"), JUNGLE_IDS);
    const seen: string[] = [];
    for (let i = 0; i < 15; i++) {
      const out = hatchNext(s, (i * 0.37) % 1)!;
      seen.push(out.baby.id);
      s = out.save;
    }
    expect(seen.slice().sort()).toEqual(babiesIn("jungle").map((b) => b.id).sort());
    expect(areaProgress(s, "jungle")).toEqual({ hatched: 15, total: 15 });
    expect(hatchNext(s, 0.5)).toBeNull();
  });

  it("counts an area's set", () => {
    let s = rescueAll(emptySave("w1-1"), ["w1-1"]);
    s = hatchNext(s, 0.1)!.save;
    expect(areaProgress(s, "jungle")).toEqual({ hatched: 1, total: 15 });
    expect(areaProgress(s, "factory")).toEqual({ hatched: 0, total: 15 });
  });

  it("says a set's count with the species' plural", () => {
    expect(setCounter("raptor", 7, 15)).toBe("Raptors 7/15");
    expect(setCounter("bolt", 1, 15)).toBe("Bolt-babies 1/15");
    expect(setCounter("woolly", 15, 15)).toBe("Woollies 15/15");
    expect(setCounter("goat", 2, 9)).toBe("Goat kids 2/9");
  });

  it("offers 'Hatch them all!' after 3 full hatches when more are waiting", () => {
    expect(offerHatchAll(2, 10)).toBe(false);
    expect(offerHatchAll(3, 0)).toBe(false);
    expect(offerHatchAll(3, 1)).toBe(true);
  });

  it("the hatch plays in order, and only rare and super shells glint", () => {
    const common = hatchTimeline("common");
    const rare = hatchTimeline("rare");
    expect(common.tellMs).toBeNull();
    expect(rare.tellMs).not.toBeNull();
    for (const t of [common, rare, hatchTimeline("super")]) {
      const order = [t.wobbleMs[0], t.wobbleMs[1], t.tellMs ?? t.wobbleMs[1], t.crackMs[0], t.crackMs[1], t.popMs, t.cardMs, t.chirpMs];
      for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThanOrEqual(order[i - 1]);
      expect(t.chirpMs).toBeLessThan(5000);
    }
  });
});

describe("babies in the hub", () => {
  it("shows at most `max` hatched babies, newest first, no repeats", () => {
    let s = rescueAll(emptySave("w1-1"), JUNGLE_IDS);
    const order: string[] = [];
    for (let i = 0; i < 15; i++) {
      const out = hatchNext(s, 0.42)!;
      order.push(out.baby.id);
      s = out.save;
    }
    const crowd = nestCrowd(s, 12, () => 0.3);
    expect(crowd).toHaveLength(12);
    expect(new Set(crowd.map((b) => b.id)).size).toBe(12);
    expect(crowd.slice(0, 6).map((b) => b.id)).toEqual(order.slice(-6).reverse());
    for (const b of crowd) expect(babyById(b.id)).toBeDefined();
  });

  it("shows everyone when there are only a few", () => {
    const s = hatchNext(rescueAll(emptySave("w1-1"), ["w1-1"]), 0.2)!.save;
    expect(nestCrowd(s, 12, Math.random)).toHaveLength(1);
    expect(nestCrowd(emptySave("w1-1"), 12, Math.random)).toEqual([]);
  });

  it("every species chirps in its own sound", () => {
    for (const sp of ["raptor", "bolt", "woolly", "plesio", "ptero", "goat", "parasaur", "golden"] as const) {
      expect(SFX[CHIRPS[sp]], sp).toBeDefined();
    }
  });
});
