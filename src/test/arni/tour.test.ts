import { describe, it, expect } from "vitest";
import { eggsLeftToHatch, finishTour, tourStep } from "../../lib/arni/tour.js";
import { emptySave, loadSave, recordWin, storeSave, type SaveData } from "../../lib/arni/save.js";
import { hatchNext } from "../../lib/arni/nest.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";

const all = { eggs: [true, true, true], coins: 0, trophies: { goal: true, eggs: true, coins: false, foes: false } };
const movedIn = (win: typeof all): SaveData => ({ ...recordWin(emptySave("w1-1"), "w1-1", win, "w1-2"), movedIn: true, introSeen: true });

describe("Nest Valley's first-visit tour", () => {
  it("with eggs waiting and nothing hatched yet, points to the nest", () => {
    expect(tourStep(movedIn(all))).toBe("nest");
  });

  it("after the first hatch, with eggs still waiting, comes back to the keeper for the rest", () => {
    const hatched = hatchNext(movedIn(all), 0.5)!.save;
    expect(tourStep(hatched)).toBe("more");
  });

  it("once every egg has hatched, points to the World 1 door", () => {
    const one = hatchNext(movedIn(all), 0.5)!.save;
    const two = hatchNext(one, 0.5)!.save;
    expect(tourStep(two)).toBe("door");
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
