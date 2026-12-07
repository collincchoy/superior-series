import { describe, it, expect } from "vitest";
import { EXIT_ART } from "../../lib/arni/exitArt.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findNest, levelGoal } from "../../lib/arni/goal.js";
import { NEST_TEST_LEVEL } from "../../lib/arni/level/levels/nestTestLevel.js";
import { TEST_LEVEL } from "../../lib/arni/level/levels/testLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { victoryText } from "../../lib/arni/victory.js";

describe("goal nest", () => {
  it("N in a level is the goal nest", () => {
    const level = parseLevel(["P....N", "######"]);
    expect(level.spawns).toContainEqual({ kind: "nest", tx: 5, ty: 0 });
    expect(findNest(level)).toEqual({ tx: 5, ty: 0 });
  });

  it("a level with a nest ends there; otherwise at a boss arena", () => {
    expect(levelGoal(parseLevel(["P....N", "######"]))).toBe("nest");
    expect(levelGoal(parseLevel(TEST_LEVEL))).toBe("boss");
  });

  it("a level can't have both a nest and a boss", () => {
    expect(() => levelGoal(parseLevel(["P.N.|.K.", "########"]))).toThrow();
  });

  it("a level with neither a nest nor a boss can't be won, so it's an error", () => {
    expect(() => levelGoal(parseLevel(["P.....", "######"]))).toThrow();
  });

  it("a level can't have two nests", () => {
    expect(() => findNest(parseLevel(["PN..N", "#####"]))).toThrow();
  });

  it("the nest must be reachable", () => {
    // On top of a cliff far too tall to jump.
    const stuck = parseLevel([
      "..........N.",
      "..........##",
      "..........##",
      "..........##",
      "..........##",
      "..........##",
      "..........##",
      "..........##",
      "..........##",
      "P.........##",
      "############",
    ]);
    expect(unreachableThings(stuck, jumpReach()).map((u) => u.what)).toContain("nest");
  });

  describe("the dev nest level (?level=nest)", () => {
    const level = parseLevel(NEST_TEST_LEVEL);
    it("ends at the nest, near the right edge", () => {
      expect(levelGoal(level)).toBe("nest");
      expect(findNest(level)!.tx).toBeGreaterThan(level.width - 10);
    });
    it("everything can be reached", () => {
      expect(unreachableThings(level, jumpReach())).toEqual([]);
    });
  });
});

describe("victory text", () => {
  it("boss levels celebrate beating Rex", () => {
    const t = victoryText({ goal: "boss", finale: false });
    expect(t.title).toBe("You beat Rex!");
    expect(t.goalTrophy).toBe("Beat Rex");
    expect(t.goalIcon).toBe("rex");
  });

  it("the finale says Rex is beaten for good", () => {
    expect(victoryText({ goal: "boss", finale: true }).title).toBe("Rex is beaten for good!");
  });

  it("a final nest level doesn't promise a next level", () => {
    expect(victoryText({ goal: "nest", finale: true }).blurb).not.toMatch(/next level/i);
  });

  it("levels without a boss end at the gate that takes the eggs home", () => {
    const t = victoryText({ goal: "nest", finale: false });
    expect(t.title).toBe("Eggs home!");
    expect(t.goalTrophy).toBe("Reach the Gate");
    expect(t.goalIcon).toBe(EXIT_ART.portalFrame);
  });
});
