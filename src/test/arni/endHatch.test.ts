import { describe, it, expect } from "vitest";
import { endSlots, eggsToHatch, hatchMode, hatchQueue, newAccolades, slotHint } from "../../lib/arni/endHatch.js";
import { hatchEgg, hatchNext, waitingEggs } from "../../lib/arni/nest.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { pinnedBaby } from "../../lib/arni/pinned.js";
import type { Trophies } from "../../lib/arni/victory.js";

const T = (o: Partial<Trophies> = {}): Trophies => ({ goal: false, eggs: false, coins: false, foes: false, ...o });
const win = (t: Partial<Trophies>) => ({ eggs: [true, true, true], coins: 0, trophies: T({ goal: true, ...t }) });

describe("which accolades are new this run", () => {
  it("a first win earns the goal", () => {
    expect(newAccolades(undefined, T({ goal: true }))).toEqual(["goal"]);
  });
  it("only what wasn't earned before, in goal, clutch, enemies order", () => {
    expect(newAccolades(T({ goal: true }), T({ goal: true, eggs: true, foes: true }))).toEqual(["clutch", "enemies"]);
    expect(newAccolades(T({ goal: true, eggs: true }), T({ goal: true, eggs: true, foes: true }))).toEqual(["enemies"]);
  });
  it("nothing on a replay that adds nothing", () => {
    expect(newAccolades(T({ goal: true, foes: true }), T({ goal: true, foes: true }))).toEqual([]);
  });
  it("the throne (no eggs) never has accolade eggs", () => {
    expect(newAccolades(undefined, T({ goal: true }), "w3b-4")).toEqual([]);
  });
});

describe("eggs to hatch on the end screen", () => {
  it("the newly earned ones that haven't hatched, in order", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({ eggs: true, foes: true }), null);
    expect(eggsToHatch(s, "w1-1", ["goal", "clutch", "enemies"])).toEqual(["w1-1#goal", "w1-1#clutch", "w1-1#enemies"]);
  });
  it("skips an accolade whose egg already hatched (an old hatch re-keyed onto it)", () => {
    const base = recordWin(emptySave("w1-1"), "w1-1", win({}), null);
    const s: SaveData = { ...base, hatched: { "w1-1#goal": "ember" } };
    expect(eggsToHatch(s, "w1-1", ["goal", "clutch"])).toEqual([]);
  });
  it("ignores accolades not in the save (not earned)", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({}), null);
    expect(eggsToHatch(s, "w1-1", ["clutch"])).toEqual([]);
  });
});

describe("hatchEgg: one specific egg", () => {
  it("hatches the named waiting egg, not the first", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({ eggs: true, foes: true }), null);
    const out = hatchEgg(s, "w1-1#enemies", 0.5);
    expect(out?.baby.id).toBe(pinnedBaby("w1-1")?.id);
    expect(out?.save.hatched["w1-1#enemies"]).toBe(out?.baby.id);
    expect(waitingEggs(out!.save)).toEqual(["w1-1#goal", "w1-1#clutch"]);
  });
  it("null when it isn't earned or already hatched", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({}), null);
    expect(hatchEgg(s, "w1-1#clutch", 0.1)).toBeNull();
    const once = hatchEgg(s, "w1-1#goal", 0.1)!;
    expect(hatchEgg(once.save, "w1-1#goal", 0.1)).toBeNull();
  });
  it("hatchNext still takes the first waiting egg", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({ foes: true }), null);
    expect(hatchNext(s, 0.3)?.eggKey).toBe("w1-1#goal");
  });
});

describe("the three end-screen slots", () => {
  const run = { eggs: 2, eggsTotal: 3, foesLeft: 2 };
  it("a new egg is 'egg'; one earned earlier shows its baby; a missing one is greyed with a hint", () => {
    let s = recordWin(emptySave("w1-1"), "w1-1", win({}), null);
    const first = hatchNext(s, 0)!;
    s = first.save;
    s = recordWin(s, "w1-1", win({}), null);
    const slots = endSlots(s, "w1-1", [], run);
    expect(slots.map((x) => x.accolade)).toEqual(["goal", "clutch", "enemies"]);
    expect(slots[0].state).toBe("baby");
    expect(slots[0].baby?.id).toBe(first.baby.id);
    expect(slots[1].state).toBe("missing");
    expect(slots[1].hint).toBe("Find all 3 in one run");
    expect(slots[2].state).toBe("missing");
    expect(slots[2].hint).toBeUndefined();
  });
  it("an earned, unhatched accolade is an egg (hatching now, or waiting at the nest)", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({ eggs: true }), null);
    const slots = endSlots(s, "w1-1", ["goal", "clutch"], { eggs: 3, eggsTotal: 3, foesLeft: 0 });
    expect(slots[0].state).toBe("egg");
    expect(slots[1].state).toBe("egg");
  });
});

describe("hints for missing accolades (the caption above already gives this run's count)", () => {
  it("the eggs trophy teaches its rule, without repeating the count", () => {
    expect(slotHint("clutch", { eggs: 0, eggsTotal: 3, foesLeft: 0 })).toBe("Find all 3 in one run");
    expect(slotHint("clutch", { eggs: 1, eggsTotal: 3, foesLeft: 0 })).toBe("Find all 3 in one run");
  });
  it("the baddies trophy needs none: its caption counts them", () => {
    expect(slotHint("enemies", { eggs: 3, eggsTotal: 3, foesLeft: 1 })).toBeUndefined();
  });
});

describe("hatch scene mode from its start data", () => {
  it("only an explicit list of egg keys is end-screen mode", () => {
    expect(hatchQueue({ eggs: ["w1-1#goal", "w1-1#clutch"] })).toEqual(["w1-1#goal", "w1-1#clutch"]);
  });
  it("no data, empty data or junk is the nest (never a stale end-screen)", () => {
    expect(hatchQueue(undefined)).toBeNull();
    expect(hatchQueue(null)).toBeNull();
    expect(hatchQueue({})).toBeNull();
    expect(hatchQueue({ eggs: [] })).toBeNull();
    expect(hatchQueue({ eggs: "w1-1#goal" })).toBeNull();
    expect(hatchQueue({ eggs: [1, 2] })).toBeNull();
  });
  it("hands back a copy", () => {
    const eggs = ["w1-1#goal"];
    expect(hatchQueue({ eggs })).not.toBe(eggs);
  });
  it("tour data is the walkthrough's guided hatch", () => {
    expect(hatchMode({ tour: "nest" })).toEqual({ kind: "tour", step: "nest" });
    expect(hatchMode({ tour: "more" })).toEqual({ kind: "tour", step: "more" });
  });
  it("end-screen eggs win over tour data, and junk tour data is the plain nest", () => {
    expect(hatchMode({ eggs: ["w1-1#goal"], tour: "nest" })).toEqual({ kind: "end", eggs: ["w1-1#goal"] });
    expect(hatchMode({ tour: "hub" })).toEqual({ kind: "nest" });
    expect(hatchMode({ tour: 1 })).toEqual({ kind: "nest" });
  });
  it("no data or empty data is the plain nest (the explicit {} the nest launches with)", () => {
    expect(hatchMode(undefined)).toEqual({ kind: "nest" });
    expect(hatchMode({})).toEqual({ kind: "nest" });
    expect(hatchMode({ eggs: [] })).toEqual({ kind: "nest" });
  });
  it("a slot about to hatch says so instead of 'waits at the nest'", () => {
    const s = recordWin(emptySave("w1-1"), "w1-1", win({}), null);
    expect(endSlots(s, "w1-1", ["goal"], run0)[0].hatching).toBe(true);
    expect(endSlots(s, "w1-1", [], run0)[0].hatching).toBe(false);
  });
});
const run0 = { eggs: 3, eggsTotal: 3, foesLeft: 0 };
