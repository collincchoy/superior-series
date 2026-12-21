import { describe, it, expect } from "vitest";
import { AREA_EGG_COUNT, BABY_AREAS, babiesIn, type BabyArea } from "../../lib/arni/babies.js";
import { PINNED_RARE, drawEggBaby, pinnedBaby } from "../../lib/arni/pinned.js";
import { awardsEggs } from "../../lib/arni/accolades.js";
import { areaForLevel, hatchNext, waitingEggs } from "../../lib/arni/nest.js";
import { levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";

const inPlay = levelsInPlay(true, true, true);
const eggLevels = inPlay.filter((l) => awardsEggs(l.id));
const areasInPlay = BABY_AREAS.filter((a) => eggLevels.some((l) => areaForLevel(l.id) === a));
const byArea = (a: BabyArea) => eggLevels.filter((l) => areaForLevel(l.id) === a);
const specials = (a: BabyArea) => babiesIn(a).filter((b) => b.rarity !== "common");

describe("pinned rares", () => {
  it("every rare and super-rare in an area with levels in play is pinned exactly once", () => {
    for (const a of areasInPlay) {
      const pinned = byArea(a).map((l) => pinnedBaby(l.id)?.id);
      expect(pinned.every(Boolean), a).toBe(true);
      expect(new Set(pinned).size, `${a} has duplicate pins`).toBe(pinned.length);
      expect(pinned.slice().sort(), a).toEqual(specials(a).map((b) => b.id).sort());
    }
  });

  it("each pin belongs to its level's own area", () => {
    for (const l of eggLevels) expect(pinnedBaby(l.id)!.area).toBe(areaForLevel(l.id));
  });

  it("the boss level's enemies egg is the world's super-rare; the Keep's is K3", () => {
    for (const l of eggLevels.filter((x) => x.id.endsWith("-5") || x.id === "w3b-3")) expect(pinnedBaby(l.id)!.rarity, l.id).toBe("super");
    expect(pinnedBaby("w3b-1")!.id).toBe("bonk");
    expect(pinnedBaby("w3b-2")!.id).toBe("squeaker");
    expect(pinnedBaby("w1-1")!.id).toBe("ember");
    expect(pinnedBaby("w1-5")!.id).toBe("prismo");
  });

  it("the throne and unknown levels pin nothing", () => {
    expect(pinnedBaby("w3b-4")).toBeUndefined();
    expect(pinnedBaby("nope")).toBeUndefined();
    expect(Object.keys(PINNED_RARE)).not.toContain("w3b-4");
  });

  it("commons == 2 x egg-awarding levels per area; every area's babies are commons or pinned", () => {
    for (const a of areasInPlay) {
      const commons = babiesIn(a).filter((b) => b.rarity === "common");
      expect(commons.length, a).toBe(2 * byArea(a).length);
      expect(commons.length + byArea(a).length, a).toBe(AREA_EGG_COUNT[a]);
    }
  });
});

describe("drawEggBaby", () => {
  it("goal and clutch eggs draw a random unhatched common of their area", () => {
    for (const acc of ["goal", "clutch"] as const) {
      for (let i = 0; i < 20; i++) {
        const b = drawEggBaby("w2-3", acc, [], i / 20)!;
        expect(b.area).toBe("factory");
        expect(b.rarity).toBe("common");
      }
    }
    const commons = babiesIn("factory").filter((b) => b.rarity === "common");
    expect(drawEggBaby("w2-3", "goal", [], 0)!.id).toBe(commons[0].id);
    expect(drawEggBaby("w2-3", "goal", [], 0.999)!.id).toBe(commons[commons.length - 1].id);
    const hatched = commons.slice(0, 9).map((b) => b.id);
    expect(drawEggBaby("w2-3", "clutch", hatched, 0.4)!.id).toBe(commons[9].id);
  });

  it("the enemies egg hatches its pinned baby, whatever the dice say", () => {
    for (const l of eggLevels) for (const r of [0, 0.5, 0.999]) expect(drawEggBaby(l.id, "enemies", [], r)!.id).toBe(pinnedBaby(l.id)!.id);
  });

  it("enemies: a pinned baby that already hatched (old random saves) falls back to any unhatched baby of the area", () => {
    const hatched = ["ember"];
    const b = drawEggBaby("w1-1", "enemies", hatched, 0.5)!;
    expect(b.area).toBe("jungle");
    expect(hatched).not.toContain(b.id);
    const left = babiesIn("jungle").filter((x) => x.id !== "ember");
    expect(drawEggBaby("w1-1", "enemies", hatched, 0)!.id).toBe(left[0].id);
    expect(drawEggBaby("w1-1", "enemies", hatched, 0.999)!.id).toBe(left[left.length - 1].id);
  });

  it("goal/clutch: an area out of commons draws any unhatched baby", () => {
    const hatched = babiesIn("goat").filter((b) => b.rarity === "common").map((b) => b.id);
    const b = drawEggBaby("w3b-1", "goal", hatched, 0.5)!;
    expect(b.area).toBe("goat");
    expect(b.rarity).not.toBe("common");
    expect(hatched).not.toContain(b.id);
  });

  it("nothing left in the area: undefined", () => {
    const all = babiesIn("goat").map((b) => b.id);
    for (const acc of ["goal", "clutch", "enemies"] as const) expect(drawEggBaby("w3b-1", acc, all, 0.5)).toBeUndefined();
  });
});

const winWith = (t: { eggs?: boolean; foes?: boolean }) => ({
  eggs: [true, true, true],
  coins: 0,
  trophies: { goal: true, eggs: !!t.eggs, coins: false, foes: !!t.foes },
});
const rescue = (ids: readonly string[], s: SaveData = emptySave("w1-1")): SaveData =>
  ids.reduce((acc, id) => recordWin(acc, id, winWith({ eggs: true, foes: true }), null), s);

function hatchAll(s: SaveData, rand: () => number): { save: SaveData; ids: string[] } {
  const ids: string[] = [];
  for (let out = hatchNext(s, rand()); out; out = hatchNext(s, rand())) {
    ids.push(out.baby.id);
    s = out.save;
  }
  return { save: s, ids };
}

describe("hatchNext uses the hybrid draw", () => {
  it("a world's set completes with no duplicates, and the enemies eggs hatch the pinned babies", () => {
    for (const seed of [0.1, 0.5, 0.93]) {
      let n = 0;
      const { save, ids } = hatchAll(rescue(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"]), () => (n++ * seed + seed / 2) % 1);
      expect(ids.slice().sort()).toEqual(babiesIn("jungle").map((b) => b.id).sort());
      expect(save.hatched["w1-3#enemies"]).toBe(pinnedBaby("w1-3")!.id);
      expect(save.hatched["w1-5#enemies"]).toBe("prismo");
      expect(waitingEggs(save)).toEqual([]);
    }
  });

  it("the Keep: 9 eggs, 9 goats, no duplicates", () => {
    const { ids } = hatchAll(rescue(["w3b-1", "w3b-2", "w3b-3"]), () => 0.42);
    expect(ids.slice().sort()).toEqual(babiesIn("goat").map((b) => b.id).sort());
  });
});

describe("converted old saves: leftovers and early rares", () => {
  const oldHatch = (hatched: Record<string, string>, s: SaveData): SaveData => ({ ...s, hatched });

  it("a leftover old common sitting in an enemies slot: nothing lost, no duplicate, no stuck egg", () => {
    // w1-1 had all 3 earned, 3 old random hatches kept (incl. a common now on w1-1#enemies).
    for (const r of [0, 0.3, 0.7, 0.999]) {
      const s = oldHatch({ "w1-1#goal": "pip", "w1-1#clutch": "mango", "w1-1#enemies": "zigzag" }, rescue(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"]));
      const { save, ids } = hatchAll(s, () => r);
      const all = Object.keys(save.hatched).map((k) => save.hatched[k]);
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBe(15); // all 15 eggs hatched, so nothing was stuck
      expect(all.slice().sort()).toEqual(babiesIn("jungle").map((b) => b.id).sort());
      expect(save.hatched["w1-1#enemies"]).toBe("zigzag"); // the kept baby stays kept
      expect(ids).not.toContain("zigzag");
    }
  });

  it("the old draw already hatched a pinned rare under another key: its enemies egg gets someone else", () => {
    const s = oldHatch({ "w1-2#goal": "ember" }, rescue(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5"]));
    const { save } = hatchAll(s, () => 0.5);
    const all = Object.keys(save.hatched).map((k) => save.hatched[k]);
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(15);
    expect(save.hatched["w1-2#goal"]).toBe("ember");
    expect(save.hatched["w1-1#enemies"]).not.toBe("ember");
    expect(babiesIn("jungle").find((b) => b.id === save.hatched["w1-1#enemies"])).toBeDefined();
  });

  it("old numeric keys left over do not block or duplicate", () => {
    const s = oldHatch({ "w1-1#2": "prismo", "w1-1#0": "pip" }, rescue(["w1-1", "w1-2"]));
    const { save } = hatchAll(s, () => 0.5);
    const all = Object.keys(save.hatched).map((k) => save.hatched[k]);
    expect(new Set(all).size).toBe(all.length);
    expect(waitingEggs(save)).toEqual([]);
    // The old keys are normalized onto the earned accolades: a level never yields more than 3 babies.
    for (const id of ["w1-1", "w1-2"]) expect(Object.keys(save.hatched).filter((k) => k.indexOf(id + "#") === 0).length).toBeLessThanOrEqual(3);
    expect(all.length).toBe(6);
    expect(save.hatched["w1-1#goal"]).toBe("pip");
    expect(save.hatched["w1-1#clutch"]).toBe("prismo");
  });
});
