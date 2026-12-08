import { describe, it, expect } from "vitest";
import { foesLeftCue, foesLeftText, lastMinionPointer, LEFT_CUES, soleFoe } from "../../lib/arni/foesLeft.js";
import { SFX, SFX_IDS } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";

describe("foesLeftCue", () => {
  it("says 10 left when the count reaches 10, 5 left at 5, and last at 1", () => {
    expect(foesLeftCue(11, 10, 20)).toBe("ten");
    expect(foesLeftCue(6, 5, 20)).toBe("five");
    expect(foesLeftCue(2, 1, 20)).toBe("last");
  });

  it("says nothing for other counts or when the count didn't go down", () => {
    expect(foesLeftCue(20, 19, 20)).toBeNull();
    expect(foesLeftCue(10, 10, 20)).toBeNull();
    expect(foesLeftCue(5, 5, 20)).toBeNull();
    expect(foesLeftCue(1, 1, 20)).toBeNull();
    expect(foesLeftCue(3, 2, 20)).toBeNull();
    expect(foesLeftCue(1, 0, 20)).toBeNull();
    expect(foesLeftCue(5, 6, 20)).toBeNull(); // never goes up, but a rise is not a cue
  });

  it("only cheers 10 left if the level had more than 10, and 5 left if more than 5", () => {
    expect(foesLeftCue(11, 10, 10)).toBeNull();
    expect(foesLeftCue(11, 10, 11)).toBe("ten");
    expect(foesLeftCue(6, 5, 5)).toBeNull();
    expect(foesLeftCue(6, 5, 6)).toBe("five");
  });

  it("the last one only needs a level with more than one foe", () => {
    expect(foesLeftCue(2, 1, 1)).toBeNull();
    expect(foesLeftCue(2, 1, 2)).toBe("last");
  });

  it("a big drop (a pound, a Mush splitting) still gives the lowest cue it crossed, once", () => {
    expect(foesLeftCue(12, 9, 20)).toBe("ten");
    expect(foesLeftCue(12, 4, 20)).toBe("five");
    expect(foesLeftCue(12, 1, 20)).toBe("last");
    expect(foesLeftCue(7, 1, 20)).toBe("last");
  });

  it("has words for each cue", () => {
    expect(foesLeftText("ten")).toBe("10 left!");
    expect(foesLeftText("five")).toBe("5 left!");
    expect(foesLeftText("last")).toBe("LAST ONE!");
    expect(LEFT_CUES).toEqual(["ten", "five", "last"]);
  });
});

describe("lastMinionPointer (super-rare bolt-baby)", () => {
  const m = { x: 500, y: 300 };
  it("points at the last minion only for a super-rare", () => {
    expect(lastMinionPointer("super", m)).toEqual(m);
    expect(lastMinionPointer("rare", m)).toBeNull();
    expect(lastMinionPointer("common", m)).toBeNull();
  });
  it("points at nothing when no minion is last", () => {
    expect(lastMinionPointer("super", null)).toBeNull();
  });
});

describe("the cue sounds", () => {
  it("exist, and have a goat-mode bleat", () => {
    for (const id of ["foesLeft", "lastOne"] as const) {
      expect(SFX_IDS).toContain(id);
      expect(SFX[id].ms).toBeGreaterThan(0);
      expect(BLEAT_VOICE[id]).toBeDefined();
    }
  });
});

describe("soleFoe (the minion the marker follows)", () => {
  const a = { x: 1, y: 2 };
  it("is the one standing minion when it is the only foe left", () => {
    expect(soleFoe([a], 1)).toEqual(a);
  });
  it("is nothing with several standing, none, or foes still to come (a boss, a Mush's splits)", () => {
    expect(soleFoe([a, a], 2)).toBeNull();
    expect(soleFoe([], 1)).toBeNull();
    expect(soleFoe([a], 3)).toBeNull();
    expect(soleFoe([a], 2)).toBeNull();
  });
});
