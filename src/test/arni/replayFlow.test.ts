import { describe, it, expect } from "vitest";
import { endButtons, endButtonW, ENDCARD } from "../../lib/arni/victory.js";
import { worldTrophyCount, levelTrophies } from "../../lib/arni/trophyRow.js";
import { levelListFor, hubStartDoor } from "../../lib/arni/hub.js";
import { tapOnLevel } from "../../lib/arni/mapTap.js";
import { emptySave, type SaveData } from "../../lib/arni/save.js";
import { LEVELS, KEEP_WORLD, type WorldId } from "../../lib/arni/level/levels/index.js";
import { awardsEggs } from "../../lib/arni/accolades.js";

describe("the end card's Retry button", () => {
  const base = { next: true, secret: false, toStatue: false };
  it("is Map, Retry, Next when a trophy is still missing (Next stays the main, last one)", () => {
    expect(endButtons({ ...base, missing: true })).toEqual([
      { id: "map", label: "Map", main: false },
      { id: "retry", label: "Retry", main: false },
      { id: "next", label: "Next Level ▶", main: true },
    ]);
  });
  it("with nowhere next but a trophy missing, Retry is the main (last) button", () => {
    expect(endButtons({ ...base, next: false, missing: true })).toEqual([
      { id: "map", label: "Map", main: false },
      { id: "retry", label: "Retry", main: true },
    ]);
  });
  it("has no Retry with all 3 trophies, or without the flag", () => {
    expect(endButtons({ ...base, missing: false }).map((b) => b.id)).toEqual(["map", "next"]);
    expect(endButtons(base).map((b) => b.id)).toEqual(["map", "next"]);
  });
  it("has no Retry on the ending or the Keep exit", () => {
    expect(endButtons({ ...base, ending: true, missing: true }).map((b) => b.id)).toEqual(["ending"]);
    expect(endButtons({ next: false, secret: false, toStatue: true, missing: true }).map((b) => b.id)).toEqual(["map", "keepExit"]);
  });
  it("a secret trail keeps Retry too", () => {
    expect(endButtons({ next: true, secret: true, toStatue: false, missing: true }).map((b) => b.label)).toEqual(["Map", "Retry", "Follow it ▶"]);
  });
  it("three buttons fit in the card with its side margin", () => {
    const w = endButtonW(3);
    expect(3 * w + 2 * ENDCARD.buttonGap).toBeLessThanOrEqual(ENDCARD.width - 24);
    expect(endButtonW(2)).toBe(ENDCARD.buttonW);
    expect(endButtonW(1)).toBe(ENDCARD.buttonW + 40);
  });
});

function withTrophies(s: SaveData, id: string, t: { goal: boolean; eggs: boolean; foes: boolean }): SaveData {
  return { ...s, levels: { ...s.levels, [id]: { eggs: [false, false, false], coins: 0, trophies: { ...t, coins: false } } } };
}

describe("worldTrophyCount", () => {
  const worlds: WorldId[] = ["1", "2", "3", "4", "5", KEEP_WORLD];
  it("totals 3 per egg-awarding level and counts none on a fresh save", () => {
    for (const w of worlds) {
      const n = levelListFor(w).filter((i) => awardsEggs(LEVELS[i].id)).length;
      expect(worldTrophyCount(emptySave("w1-1"), w)).toEqual({ earned: 0, total: 3 * n });
    }
  });
  it("Goat Keep's throne has no trophies, so its total is 3 less than its level count x 3", () => {
    const keep = levelListFor(KEEP_WORLD);
    expect(worldTrophyCount(emptySave("w1-1"), KEEP_WORLD).total).toBe(3 * (keep.length - 1));
  });
  it("counts earned trophies of that world only", () => {
    const [a, b] = levelListFor("1").map((i) => LEVELS[i].id);
    let s = withTrophies(emptySave("w1-1"), a, { goal: true, eggs: true, foes: false });
    s = withTrophies(s, b, { goal: true, eggs: false, foes: false });
    expect(worldTrophyCount(s, "1").earned).toBe(3);
    expect(worldTrophyCount(s, "2").earned).toBe(0);
    expect(levelTrophies(s, a)?.filter((t) => t.earned)).toHaveLength(2);
  });
  it("is zero of zero for a world with no levels", () => {
    expect(worldTrophyCount(emptySave("w1-1"), "9" as WorldId)).toEqual({ earned: 0, total: 0 });
  });
});

describe("tapOnLevel (touch: first tap selects, second plays)", () => {
  it("mouse and other non-touch pointers play at once", () => {
    expect(tapOnLevel({ touch: false, armed: null, slot: 2 })).toEqual({ play: true, armed: null });
  });
  it("touch: first tap selects and arms that node", () => {
    expect(tapOnLevel({ touch: true, armed: null, slot: 2 })).toEqual({ play: false, armed: 2 });
  });
  it("touch: second tap on the same node plays", () => {
    expect(tapOnLevel({ touch: true, armed: 2, slot: 2 })).toEqual({ play: true, armed: null });
  });
  it("touch: a tap on another node re-arms it instead", () => {
    expect(tapOnLevel({ touch: true, armed: 2, slot: 3 })).toEqual({ play: false, armed: 3 });
  });
});

describe("hubStartDoor", () => {
  const moved = { ...emptySave("w1-1"), movedIn: true, tourDone: true };
  it("returns to the last door used", () => {
    expect(hubStartDoor({ hub: {}, last: "3", save: moved })).toBe("3");
  });
  it("keeps explicit spots and doors", () => {
    expect(hubStartDoor({ hub: { door: "2" }, last: "3", save: moved })).toBe("2");
    expect(hubStartDoor({ hub: { atNest: true }, last: "3", save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: { atShop: true }, last: "3", save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: { atGoatStatue: true }, last: "3", save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: { atBoard: true }, last: "3", save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: { atTimes: true }, last: "3", save: moved })).toBeUndefined();
  });
  it("keeps today's spot right after the ending and on the walkthrough", () => {
    expect(hubStartDoor({ hub: { party: true }, last: "3", save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: {}, last: "3", save: { ...moved, tourDone: false } })).toBeUndefined();
  });
  it("has nothing to return to before any door was used, or for an unknown id", () => {
    expect(hubStartDoor({ hub: {}, last: null, save: moved })).toBeUndefined();
    expect(hubStartDoor({ hub: {}, last: "zz", save: moved })).toBeUndefined();
  });
});
