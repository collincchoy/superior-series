import { describe, it, expect } from "vitest";
import { doorArrow, eggsLeftToHatch, finishTour, settleTour, tourStep } from "../../lib/arni/tour.js";
import { setBuddy } from "../../lib/arni/buddy.js";
import { emptySave, loadSave, recordWin, storeSave, type SaveData } from "../../lib/arni/save.js";
import { hatchNext } from "../../lib/arni/nest.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";

const all = { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: false } };
const movedIn = (win: typeof all): SaveData => ({ ...recordWin(emptySave("w1-1"), "w1-1", win, "w1-2"), movedIn: true, introSeen: true });
/** The guided hatch done right: hatch the next egg and tap Make buddy. */
const hatchAndPick = (s: SaveData): SaveData => {
  const out = hatchNext(s, 0.5)!;
  return setBuddy(out.save, out.baby.id);
};

describe("World Hub's first-visit tour", () => {
  it("with eggs waiting and nothing hatched yet, points to the nest", () => {
    expect(tourStep(movedIn(all))).toBe("nest");
  });

  it("after the first hatch and Make buddy, with eggs still waiting, comes back to the keeper for the rest", () => {
    expect(tourStep(hatchAndPick(movedIn(all)))).toBe("more");
  });

  it("once every egg has hatched, points to the World 1 door", () => {
    const two = hatchNext(hatchAndPick(movedIn(all)), 0.5)!.save;
    expect(tourStep(two)).toBe("door");
  });

  it("quitting the guided hatch before Make buddy guides the next egg again (a buddy is required)", () => {
    const quit = hatchNext(movedIn(all), 0.5)!.save; // the baby is saved as the egg starts hatching
    expect(quit.buddy).toBeNull();
    expect(tourStep(quit)).toBe("nest");
  });

  it("a player who already has a buddy (babies hatched before moving in) skips the guided hatch", () => {
    const before = hatchAndPick(movedIn(all));
    expect(tourStep(before)).toBe("more");
  });

  it("counts the eggs still to hatch", () => {
    expect(eggsLeftToHatch(movedIn(all))).toBe(2);
    expect(eggsLeftToHatch(hatchNext(movedIn(all), 0.5)!.save)).toBe(1);
  });

  it("with no eggs to hatch, goes straight to the door", () => {
    expect(tourStep({ ...emptySave("w1-1"), movedIn: true, introSeen: true })).toBe("door");
  });

  it("is over once Arni goes through a door, and stays over", () => {
    const done = finishTour(movedIn(all));
    expect(tourStep(done)).toBeNull();
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    storeSave(storage, done);
    expect(tourStep(loadSave(storage, LEVEL_IDS))).toBeNull();
  });

  it("never runs before moving in", () => {
    expect(tourStep(recordWin(emptySave("w1-1"), "w1-1", all, "w1-2"))).toBeNull();
  });
});

describe("settling a walkthrough that can't ask for a buddy any more", () => {
  it("every egg hatched with no buddy (each guided hatch quit): the first baby becomes the buddy", () => {
    const one = hatchNext(movedIn(all), 0.5)!;
    const two = hatchNext(one.save, 0.5)!.save;
    expect(two.buddy).toBeNull();
    const settled = settleTour(two);
    expect(settled.buddy).toBe(one.baby.id);
    expect(tourStep(settled)).toBe("door");
  });

  it("leaves every other save as it is", () => {
    const waiting = hatchNext(movedIn(all), 0.5)!.save;
    expect(settleTour(waiting)).toBe(waiting);
    const picked = hatchAndPick(movedIn(all));
    expect(settleTour(picked)).toBe(picked);
    const none = { ...emptySave("w1-1"), movedIn: true, introSeen: true };
    expect(settleTour(none)).toBe(none);
    const done = finishTour(hatchNext(hatchNext(movedIn(all), 0.5)!.save, 0.5)!.save);
    expect(settleTour(done)).toBe(done);
  });
});

describe("the arrow on the way to the World 1 door", () => {
  const lift = { x: 25 * 64, top: 10 * 64 };
  const door = { x: 420, y: 398 };
  const at = (arni: { x: number; feetY: number }, scrollX: number, top = lift.top) => doorArrow({ arni, lift: { x: lift.x, top }, door, scrollX });

  it("downstairs, sits over the moving platform and goes up and down with it", () => {
    const low = at({ x: 28.5 * 64, feetY: 12 * 64 }, 1184);
    expect(low).toMatchObject({ x: lift.x, arrow: "▼" });
    expect(low.y).toBeLessThan(lift.top);
    expect(at({ x: 28.5 * 64, feetY: 12 * 64 }, 1184, 7 * 64).y).toBe(low.y - 3 * 64);
  });

  it("stays on the platform while he stands right under it", () => {
    expect(at({ x: lift.x, feetY: 12 * 64 }, 960).arrow).toBe("▼");
  });

  it("once he's aboard, or upstairs, points to the door: from the screen's edge while the door is out of view", () => {
    for (const arni of [{ x: lift.x, feetY: lift.top }, { x: 22 * 64, feetY: 7 * 64 + 2 }]) {
      const a = at(arni, 960);
      expect(a.arrow).toBe("◀");
      expect(a.y).toBe(door.y);
      expect(a.x).toBeGreaterThan(960);
      expect(a.x).toBeLessThan(960 + 200);
    }
    expect(at({ x: 10 * 64, feetY: 7 * 64 + 2 }, 0)).toEqual({ ...door, arrow: "◀" });
  });
});
