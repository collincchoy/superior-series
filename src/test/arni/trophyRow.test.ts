import { describe, it, expect } from "vitest";
import { emptySave, type SaveData } from "../../lib/arni/save.js";
import { TROPHY_ICON, TROPHY_LABEL, endCaption, levelTrophies, startTrophies, trophySummary } from "../../lib/arni/trophyRow.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { exitAssetList } from "../../lib/arni/exitArt.js";
import { eggsExpected, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { awardsEggs } from "../../lib/arni/accolades.js";

// One look for a level's 3 trophies (clear, all eggs, all baddies) on the level
// map, the end-of-level screen and the level start.

const none = { goal: false, eggs: false, coins: false, foes: false };
function withLevel(save: SaveData, id: string, t: Partial<typeof none>): SaveData {
  return { ...save, levels: { ...save.levels, [id]: { eggs: [false, false, false], coins: 0, trophies: { ...none, ...t } } } };
}

describe("the trophy icons", () => {
  it("are the exit gate, an egg and a banana, in that order", () => {
    expect(TROPHY_ICON).toEqual({ goal: "exit-portal-frame", clutch: "egg", enemies: "banana-bunchling" });
  });

  it("every icon is a texture the preview loads", () => {
    const loaded = new Set<string>([...Object.keys(ASSETS), ...exitAssetList().map((a) => a.key)]);
    for (const key of Object.values(TROPHY_ICON)) expect(loaded.has(key), key).toBe(true);
  });

  it("have one short label each, the same on every surface, in words players use (no \"clutch\")", () => {
    expect(TROPHY_LABEL).toEqual({ goal: "Clear", clutch: "3/3 eggs", enemies: "All baddies" });
  });
});

describe("a level's trophies", () => {
  it("are all missing on a level not played yet", () => {
    expect(levelTrophies(emptySave("w1-1"), "w1-2")).toEqual([
      { accolade: "goal", earned: false },
      { accolade: "clutch", earned: false },
      { accolade: "enemies", earned: false },
    ]);
  });

  it("are earned as the level earns them, hatched or not", () => {
    let s = withLevel(emptySave("w1-1"), "w1-2", { goal: true, foes: true });
    expect(levelTrophies(s, "w1-2")!.map((t) => t.earned)).toEqual([true, false, true]);
    s = { ...s, hatched: { "w1-2#goal": "ember" } };
    expect(levelTrophies(s, "w1-2")!.map((t) => t.earned)).toEqual([true, false, true]);
  });

  it("none for a level that awards no eggs (the throne keeps its old badges)", () => {
    expect(levelTrophies(emptySave("w1-1"), "w3b-4")).toBeNull();
  });

  it("every level in play that awards eggs has them", () => {
    for (const def of levelsInPlay(true, true)) if (awardsEggs(def.id)) expect(levelTrophies(emptySave("w1-1"), def.id), def.id).not.toBeNull();
  });
});

describe("the level start row", () => {
  it("shows this level's 3 trophies while any is still missing", () => {
    expect(startTrophies(emptySave("w1-1"), "w1-2")!.map((t) => t.earned)).toEqual([false, false, false]);
    const s = withLevel(emptySave("w1-1"), "w1-2", { goal: true, eggs: true });
    expect(startTrophies(s, "w1-2")!.map((t) => t.earned)).toEqual([true, true, false]);
  });

  it("stays away once the level has all 3", () => {
    expect(startTrophies(withLevel(emptySave("w1-1"), "w1-2", { goal: true, eggs: true, foes: true }), "w1-2")).toBeNull();
  });

  it("not on the throne or an unknown level", () => {
    expect(startTrophies(emptySave("w1-1"), "w3b-4")).toBeNull();
    expect(startTrophies(emptySave("w1-1"), "nope")).toBeNull();
  });
});

describe("\"3/3 eggs\" is always true", () => {
  it("every level that awards eggs has exactly 3 to find", () => {
    for (const def of levelsInPlay(true, true)) if (awardsEggs(def.id)) expect(eggsExpected(def), def.id).toBe(3);
  });
});

describe("the level map's summary line", () => {
  it("uses the same labels, ticked once earned", () => {
    const s = withLevel(emptySave("w1-1"), "w1-2", { goal: true, foes: true });
    expect(trophySummary(s, "w1-2")).toBe("Clear ✓ · 3/3 eggs ✗ · All baddies ✓");
  });

  it("nothing until the level is beaten, or on the throne", () => {
    expect(trophySummary(emptySave("w1-1"), "w1-2")).toBeNull();
    expect(trophySummary(withLevel(emptySave("w1-1"), "w3b-4", { goal: true }), "w3b-4")).toBeNull();
  });
});

describe("the end screen's caption under each trophy", () => {
  const run = { eggs: 2, eggsTotal: 3, foesLeft: 5, foesTotal: 17 };
  it("an earned trophy keeps its name, even when this run fell short (earned on an earlier run)", () => {
    expect(endCaption("goal", run, true)).toBe("Clear");
    expect(endCaption("clutch", run, true)).toBe("3/3 eggs");
    expect(endCaption("enemies", run, true)).toBe("All baddies");
  });
  it("a missing one shows how close this run came", () => {
    expect(endCaption("clutch", run, false)).toBe("2/3 eggs");
    expect(endCaption("enemies", run, false)).toBe("All baddies 12/17");
  });
});
