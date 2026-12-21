import { describe, it, expect } from "vitest";
import { hubReturn } from "../../lib/arni/hub.js";
import { KEEPER_WALK, keeperTalkDue, keeperWalkStep, markKeeperTalk, newKeeperWalk } from "../../lib/arni/keeperWalk.js";
import { ENCORE_WORLD, KEEP_WORLD, LEVELS, LEVEL_IDS, endsWorld } from "../../lib/arni/level/levels/index.js";
import { levelTitle } from "../../lib/arni/mapNodes.js";
import { advanceSlots } from "../../lib/arni/mapAdvance.js";
import { emptySave, loadSave, storeSave, type SaveData } from "../../lib/arni/save.js";
import { endButtons, victoryText } from "../../lib/arni/victory.js";

const idx = (id: string) => LEVEL_IDS.indexOf(id);
const arrived: SaveData = { ...emptySave("w1-1"), movedIn: true, introSeen: true };

describe("first time in the World Hub: Arni walks over to Nana Tess", () => {
  it("is due on the first load into the hub, once", () => {
    expect(keeperTalkDue(arrived, {})).toBe(true);
    expect(keeperTalkDue(markKeeperTalk(arrived), {})).toBe(false);
  });

  it("not before moving in, nor for a player whose walkthrough is already over", () => {
    expect(keeperTalkDue({ ...arrived, movedIn: false }, {})).toBe(false);
    expect(keeperTalkDue({ ...arrived, tourDone: true }, {})).toBe(false);
  });

  it("not when the hub opens at a chosen spot", () => {
    expect(keeperTalkDue(arrived, { atNest: true })).toBe(false);
    expect(keeperTalkDue(arrived, { door: "1" })).toBe(false);
  });

  it("is remembered by the save", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    storeSave(storage, markKeeperTalk(arrived));
    expect(loadSave(storage, LEVEL_IDS).keeperTalkSeen).toBe(true);
  });

  it("waits a moment, walks to her side, stops, then talks", () => {
    let walk = newKeeperWalk();
    let x = 864;
    const keeper = 488;
    const first = keeperWalkStep(walk, 16, x, keeper);
    expect(first.input.left).toBe(false);
    expect(first.talk).toBe(false);
    let talked = false;
    for (let t = 0; t < 10000 && !talked; t += 16) {
      const r = keeperWalkStep(walk, 16, x, keeper);
      walk = r.walk;
      expect(r.input.jump || r.input.attack || r.input.special || r.input.right).toBe(false);
      if (r.input.left) x -= 4;
      talked = r.talk;
    }
    expect(talked).toBe(true);
    expect(x).toBeGreaterThan(keeper);
    expect(x - keeper).toBeLessThanOrEqual(KEEPER_WALK.reach);
  });

  it("walks right if he starts on her other side", () => {
    const r = keeperWalkStep({ ...newKeeperWalk(), ms: KEEPER_WALK.waitMs }, 16, 100, 488);
    expect(r.input.right).toBe(true);
    expect(r.input.left).toBe(false);
  });

  it("never holds him for ever: blocked on the way, she talks anyway", () => {
    let walk = newKeeperWalk();
    let talked = false;
    for (let t = 0; t < KEEPER_WALK.giveUpMs + 2000 && !talked; t += 16) {
      const r = keeperWalkStep(walk, 16, 2000, 488);
      walk = r.walk;
      talked = r.talk;
    }
    expect(talked).toBe(true);
  });
});

describe("the end of a world leads back to the World Hub", () => {
  it("knows each world's last level", () => {
    for (const id of ["w1-5", "w2-5", "w3-5", "w4-5", "w5-5", "w3b-4", "w4b-2"]) expect(endsWorld(idx(id)), id).toBe(true);
    for (const id of ["w1-1", "w1-4", "w3b-3", "w4b-1"]) expect(endsWorld(idx(id)), id).toBe(false);
    expect(endsWorld(-1)).toBe(false);
  });

  it("the end card's main button is World Hub, not Next Level", () => {
    const o = { next: false, secret: false, toStatue: false, toHub: true };
    expect(endButtons(o)).toEqual([
      { id: "map", label: "Map", main: false },
      { id: "hub", label: "World Hub ▶", main: true },
    ]);
    expect(endButtons({ ...o, missing: true }).map((b) => b.id)).toEqual(["map", "retry", "hub"]);
  });

  it("the ending, the concert and the Keep's way out still come first", () => {
    const o = { next: false, secret: false, toStatue: false, toHub: true };
    expect(endButtons({ ...o, ending: true }).map((b) => b.id)).toEqual(["ending"]);
    expect(endButtons({ ...o, concert: true }).map((b) => b.id)).toEqual(["concert"]);
    expect(endButtons({ ...o, toStatue: true }).map((b) => b.id)).toEqual(["map", "keepExit"]);
  });

  it("the card doesn't promise a next level", () => {
    expect(victoryText({ goal: "boss", finale: false, toHub: true }).blurb).toBe("Rex will be back…\nOff to the World Hub!");
    expect(victoryText({ goal: "nest", finale: false, toHub: true }).blurb).not.toMatch(/next level/i);
  });

  it("lands by the world's door, or by Brent for Starry Encore (it has no door)", () => {
    expect(hubReturn("2")).toEqual({ door: "2" });
    expect(hubReturn(KEEP_WORLD)).toEqual({ door: KEEP_WORLD });
    expect(hubReturn(ENCORE_WORLD)).toEqual({ atBrent: true });
    expect(hubReturn(undefined)).toEqual({});
  });
});

describe("Next Level: Arni walks along the map first", () => {
  const world1 = [0, 1, 2, 3, 4];
  const open = () => true;
  it("goes from the beaten level's stop to the next one's", () => {
    expect(advanceSlots(world1, { from: 1, to: 2 }, open)).toEqual({ from: 1, to: 2 });
    const peaks = [idx("w3-1"), idx("w3-2")];
    expect(advanceSlots(peaks, { from: peaks[0], to: peaks[1] }, open)).toEqual({ from: 0, to: 1 });
  });
  it("is just the map when there's nowhere to walk", () => {
    expect(advanceSlots(world1, undefined, open)).toBeNull();
    expect(advanceSlots(world1, { from: 4, to: 5 }, open)).toBeNull();
    expect(advanceSlots(world1, { from: 1, to: 2 }, (i) => i !== 2)).toBeNull();
  });
});

describe("the pause menu names the level", () => {
  it("the way the world's map does", () => {
    expect(levelTitle(idx("w1-1"), true)).toBe(`1-1 · ${LEVELS[idx("w1-1")].name}`);
    expect(levelTitle(idx("w3b-2"), true)).toBe(`K-2 · ${LEVELS[idx("w3b-2")].name}`);
    expect(levelTitle(idx("w2-1"), false)).toBe(`Level 6 · ${LEVELS[idx("w2-1")].name}`);
    expect(levelTitle(-1, true)).toBeNull();
  });
});
