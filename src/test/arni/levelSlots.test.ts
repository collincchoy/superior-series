import { describe, it, expect } from "vitest";
import { emptySave, type SaveData } from "../../lib/arni/save.js";
import { levelSlots, slotSummary, startBanner, accoladesEverEarned } from "../../lib/arni/levelSlots.js";
import { pinnedBaby } from "../../lib/arni/pinned.js";
import { levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { awardsEggs } from "../../lib/arni/accolades.js";

const none = { goal: false, eggs: false, coins: false, foes: false };
function withLevel(save: SaveData, id: string, t: Partial<typeof none>): SaveData {
  return { ...save, levels: { ...save.levels, [id]: { eggs: [false, false, false], coins: 0, trophies: { ...none, ...t } } } };
}

describe("a level's 3 egg slots", () => {
  it("an unbeaten level shows 3 empty slots, the enemies one as the pinned baby's silhouette", () => {
    const slots = levelSlots(emptySave("w1-1"), "w1-2")!;
    expect(slots.map((s) => [s.accolade, s.state])).toEqual([["goal", "empty"], ["clutch", "empty"], ["enemies", "empty"]]);
    const pinned = pinnedBaby("w1-2")!;
    expect(slots[2].silhouette).toEqual({ species: pinned.species, rarity: pinned.rarity });
    expect(slots[0].silhouette).toBeUndefined();
    expect(slots[1].silhouette).toBeUndefined();
  });

  it("the boss level's enemies slot is a gold (super-rare) silhouette, the others silver", () => {
    expect(levelSlots(emptySave("w1-1"), "w1-5")![2].silhouette?.rarity).toBe("super");
    expect(levelSlots(emptySave("w1-1"), "w1-1")![2].silhouette?.rarity).toBe("rare");
  });

  it("an earned accolade is an egg until it hatches, then the baby's face", () => {
    let s = withLevel(emptySave("w1-1"), "w1-2", { goal: true, foes: true });
    let slots = levelSlots(s, "w1-2")!;
    expect(slots.map((x) => x.state)).toEqual(["egg", "empty", "egg"]);
    s = { ...s, hatched: { "w1-2#goal": "ember", "w1-2#enemies": pinnedBaby("w1-2")!.id } };
    slots = levelSlots(s, "w1-2")!;
    expect(slots.map((x) => x.state)).toEqual(["baby", "empty", "baby"]);
    expect(slots[2].baby?.id).toBe(pinnedBaby("w1-2")!.id);
    expect(slots[2].silhouette).toBeUndefined();
  });

  it("a level that awards no eggs (the Goat King's throne) has no slots", () => {
    expect(levelSlots(emptySave("w1-1"), "w3b-4")).toBeNull();
  });

  it("every level in play that awards eggs has slots", () => {
    for (const l of levelsInPlay(true, true)) expect(levelSlots(emptySave("w1-1"), l.id) !== null).toBe(awardsEggs(l.id));
  });
});

describe("which kinds of accolade have been earned anywhere", () => {
  it("none on a fresh save, then each kind as a level earns it", () => {
    expect(accoladesEverEarned(emptySave("w1-1"))).toEqual([]);
    const s = withLevel(withLevel(emptySave("w1-1"), "w1-1", { goal: true }), "w1-2", { foes: true });
    expect(accoladesEverEarned(s)).toEqual(["goal", "enemies"]);
  });
});

describe("the level start banner", () => {
  it("spells out the 3 eggs on a fresh save", () => {
    expect(startBanner(emptySave("w1-1"), "w3-1")).toBe("Earn 3 eggs: reach the gate · find all 3 eggs · beat every banana");
  });

  it("a boss level says beat <boss name>", () => {
    expect(startBanner(emptySave("w1-1"), "w1-5")).toBe("Earn 3 eggs: beat Rex · find all 3 eggs · beat every banana");
    expect(startBanner(emptySave("w1-1"), "w3-5")).toBe("Earn 3 eggs: beat Banana Split · find all 3 eggs · beat every banana");
  });

  it("shows until each kind has been earned at least once, anywhere", () => {
    let s = withLevel(emptySave("w1-1"), "w1-1", { goal: true, eggs: true });
    expect(startBanner(s, "w1-3")).not.toBeNull();
    s = withLevel(s, "w2-1", { foes: true });
    expect(startBanner(s, "w1-3")).toBeNull();
    expect(startBanner(s, "w3-1")).toBeNull();
  });

  it("not on a level that awards no eggs", () => {
    expect(startBanner(emptySave("w1-1"), "w3b-4")).toBeNull();
  });

  it("not on an unknown level", () => {
    expect(startBanner(emptySave("w1-1"), "nope")).toBeNull();
  });
});

describe("the level list's summary line (worded from the 3 slots)", () => {
  it("names each accolade, ticked once earned", () => {
    const s = withLevel(emptySave("w1-1"), "w1-2", { goal: true, foes: true });
    expect(slotSummary(s, "w1-2")).toBe("Beat Rex ✓ · All 3 eggs in one run ✗ · Every banana ✓");
  });
  it("a nest-goal level says reach the gate", () => {
    const s = withLevel(emptySave("w1-1"), "w3-1", { goal: true, eggs: true });
    expect(slotSummary(s, "w3-1")).toBe("Reach the gate ✓ · All 3 eggs in one run ✓ · Every banana ✗");
  });
  it("nothing for a level not beaten yet, or one with no slots (the throne)", () => {
    expect(slotSummary(emptySave("w1-1"), "w1-2")).toBeNull();
    expect(slotSummary(withLevel(emptySave("w1-1"), "w3b-4", { goal: true }), "w3b-4")).toBeNull();
  });
});
