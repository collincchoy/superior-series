import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { LEVELS, LIVE_LEVEL_COUNT, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { WATER_TEST_DEF, WATER_TEST_LEVEL } from "../../lib/arni/level/levels/waterTestLevel.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import {
  NO_WATER,
  isWaterAt,
  waterTintedCell,
  levelWater,
  tideCycleMs,
  tideWarning,
  tideWarningStarted,
  waterContact,
  waterDepthAt,
  waterMotion,
  waterProblems,
  waterSurfaceRows,
  waterSurfaceY,
  type WaterDef,
} from "../../lib/arni/water.js";

const T = TILE_SIZE;

/** 10 wide, 8 tall: a floor at row 6, a solid block at (4,4), a pit at column 8, Arni at (0,5). */
const LEVEL = parseLevel([
  "..........",
  "..........",
  "..........",
  "..........",
  "....#.....",
  "P.........",
  "########.#",
  "########.#",
]);

const TIDE: WaterDef = { kind: "tide", low: 6, high: 3, lowMs: 4000, riseMs: 2000, highMs: 3000, fallMs: 1000, warnMs: 1000 };
const STEPS: WaterDef = { kind: "steps", surfaces: [7, 5, 2], moveMs: 1500 };

describe("water surface over time", () => {
  it("a fixed surface never moves", () => {
    const fixed: WaterDef = { kind: "fixed", surface: 4 };
    for (const ms of [0, 1234, 99999, -50]) {
      expect(waterSurfaceY(fixed, ms)).toBe(4 * T);
      expect(waterMotion(fixed, ms)).toBe("still");
    }
  });

  it("a tide holds low, rises, holds high, then falls back", () => {
    expect(tideCycleMs(TIDE)).toBe(10000);
    expect(waterSurfaceY(TIDE, 0)).toBe(6 * T);
    expect(waterSurfaceY(TIDE, 3999)).toBe(6 * T);
    expect(waterMotion(TIDE, 2000)).toBe("still");
    // Rising: strictly between low and high, half-way at the middle (eased).
    const mid = waterSurfaceY(TIDE, 5000);
    expect(mid).toBeCloseTo(4.5 * T);
    expect(waterSurfaceY(TIDE, 4500)).toBeGreaterThan(mid);
    expect(waterSurfaceY(TIDE, 4500)).toBeLessThan(6 * T);
    expect(waterMotion(TIDE, 5000)).toBe("rising");
    expect(waterSurfaceY(TIDE, 6000)).toBe(3 * T);
    expect(waterSurfaceY(TIDE, 8999)).toBe(3 * T);
    expect(waterMotion(TIDE, 7000)).toBe("still");
    expect(waterSurfaceY(TIDE, 9500)).toBeCloseTo(4.5 * T);
    expect(waterMotion(TIDE, 9500)).toBe("falling");
  });

  it("wraps across periods (and before zero)", () => {
    for (const ms of [0, 2500, 5000, 7777, 9500]) {
      expect(waterSurfaceY(TIDE, ms + 3 * 10000)).toBeCloseTo(waterSurfaceY(TIDE, ms));
      expect(waterMotion(TIDE, ms + 10000)).toBe(waterMotion(TIDE, ms));
      expect(waterSurfaceY(TIDE, ms - 10000)).toBeCloseTo(waterSurfaceY(TIDE, ms));
    }
    // The end of one fall meets the start of the next low hold.
    expect(waterSurfaceY(TIDE, 9999.9)).toBeCloseTo(6 * T, 0);
    expect(waterSurfaceY(TIDE, 10000)).toBe(6 * T);
  });

  it("warns just before the water starts rising, and only then", () => {
    expect(tideWarning(TIDE, 2999)).toBe(false);
    expect(tideWarning(TIDE, 3000)).toBe(true);
    expect(tideWarning(TIDE, 3999)).toBe(true);
    expect(tideWarning(TIDE, 4000)).toBe(false); // it's rising now
    expect(tideWarning(TIDE, 13500)).toBe(true);
    expect(tideWarning({ kind: "fixed", surface: 3 }, 3500)).toBe(false);
    expect(tideWarning(STEPS, 3500)).toBe(false);
  });

  it("the warning's start is a rising edge: once per tide, never per frame, never on fixed water", () => {
    let starts = 0;
    let prev = 0;
    for (let ms = 16; ms <= 3 * 10000; ms += 16) {
      if (tideWarningStarted(TIDE, prev, ms)) starts++;
      prev = ms;
    }
    expect(starts).toBe(3); // one per 10s cycle, though the warning lasts 1s (~60 frames)
    expect(tideWarningStarted(TIDE, 2990, 3010)).toBe(true);
    expect(tideWarningStarted(TIDE, 3010, 3026)).toBe(false); // still warning
    expect(tideWarningStarted(TIDE, 3990, 4010)).toBe(false); // the warning ending is not a start
    expect(tideWarningStarted({ kind: "fixed", surface: 3 }, 2990, 3010)).toBe(false);
    expect(tideWarningStarted(STEPS, 2990, 3010)).toBe(false);
    expect(tideWarningStarted({ ...TIDE, warnMs: 0 }, 2990, 3010)).toBe(false);
  });

  it("a stepped program (the pirate-deck flood) moves to each step when the boss advances it", () => {
    expect(waterSurfaceY(STEPS, 0, 0)).toBe(7 * T);
    expect(waterSurfaceY(STEPS, 99999, 0)).toBe(7 * T);
    expect(waterMotion(STEPS, 500, 0)).toBe("still");
    // Step 1: eases up from 7 to 5 over moveMs, then stays.
    expect(waterSurfaceY(STEPS, 0, 1)).toBe(7 * T);
    expect(waterSurfaceY(STEPS, 750, 1)).toBeCloseTo(6 * T);
    expect(waterMotion(STEPS, 750, 1)).toBe("rising");
    expect(waterSurfaceY(STEPS, 1500, 1)).toBe(5 * T);
    expect(waterSurfaceY(STEPS, 60000, 1)).toBe(5 * T);
    expect(waterMotion(STEPS, 1500, 1)).toBe("still");
    expect(waterSurfaceY(STEPS, 1500, 2)).toBe(2 * T);
    // Past the last step it stays at the last one.
    expect(waterSurfaceY(STEPS, 1500, 9)).toBe(2 * T);
    expect(waterSurfaceY(STEPS, 0, -1)).toBe(7 * T);
  });

  it("a stepped program can drain too", () => {
    const drain: WaterDef = { kind: "steps", surfaces: [2, 6], moveMs: 1000 };
    expect(waterMotion(drain, 500, 1)).toBe("falling");
    expect(waterSurfaceY(drain, 500, 1)).toBeCloseTo(4 * T);
  });
});

describe("what is underwater", () => {
  const surface = 3 * T;

  it("open cells below the line are water; above it they are air", () => {
    expect(isWaterAt(LEVEL, surface, 1 * T + 10, 5 * T + 10)).toBe(true);
    expect(isWaterAt(LEVEL, surface, 1 * T + 10, 2 * T + 10)).toBe(false);
  });

  it("exactly at the surface is not underwater yet (depth 0)", () => {
    expect(isWaterAt(LEVEL, surface, 1 * T + 10, surface)).toBe(false);
    expect(waterDepthAt(LEVEL, surface, 1 * T + 10, surface)).toBe(0);
    expect(isWaterAt(LEVEL, surface, 1 * T + 10, surface + 0.5)).toBe(true);
  });

  it("solid tiles below the line are not water", () => {
    expect(isWaterAt(LEVEL, surface, 4 * T + 10, 4 * T + 10)).toBe(false); // the block
    expect(isWaterAt(LEVEL, surface, 1 * T + 10, 6 * T + 10)).toBe(false); // the floor
    expect(waterDepthAt(LEVEL, surface, 1 * T + 10, 6 * T + 10)).toBe(0);
  });

  it("a pit fills with water, but nothing below the map or past its sides is water", () => {
    expect(isWaterAt(LEVEL, surface, 8 * T + 10, 7 * T + 10)).toBe(true);
    expect(isWaterAt(LEVEL, surface, 8 * T + 10, 8 * T + 10)).toBe(false);
    expect(isWaterAt(LEVEL, surface, -5, 5 * T)).toBe(false);
    expect(isWaterAt(LEVEL, surface, 10 * T + 5, 5 * T)).toBe(false);
  });

  it("depth is how far below the surface a point is", () => {
    expect(waterDepthAt(LEVEL, surface, 1 * T + 10, 5 * T)).toBe(2 * T);
    expect(waterDepthAt(LEVEL, surface, 1 * T + 10, 2 * T)).toBe(0);
  });

  it("a body is in water by the part of it below the line", () => {
    const at = (top: number, h = 60) => ({ left: 1 * T, right: 1 * T + 40, top, bottom: top + h });
    // Feet exactly on the surface: dry.
    expect(waterContact(LEVEL, surface, at(surface - 60))).toEqual(NO_WATER);
    // Half in.
    const half = waterContact(LEVEL, surface, at(surface - 30));
    expect(half.inWater).toBe(true);
    expect(half.depth).toBe(30);
    expect(half.submerged).toBeCloseTo(0.5);
    // All the way under.
    const under = waterContact(LEVEL, surface, at(surface + 20));
    expect(under).toEqual({ inWater: true, depth: 60, submerged: 1 });
  });

  it("a body inside a solid tile below the line isn't swimming", () => {
    expect(waterContact(LEVEL, surface, { left: 4 * T + 4, right: 4 * T + 40, top: 4 * T + 2, bottom: 4 * T + 50 })).toEqual(NO_WATER);
  });
});

describe("advancing a flood mid-move", () => {
  it("starts the next move from where the water is, not from the previous step", () => {
    // Step 1 (7 -> 5) is half done at t=750: the line is mid-way. Step 2 starts there.
    const mid = waterSurfaceY(STEPS, 750, 1) / T;
    expect(mid).toBeGreaterThan(5);
    expect(mid).toBeLessThan(7);
    expect(waterSurfaceY(STEPS, 0, 2, mid)).toBeCloseTo(mid * T);
    // ...and it still arrives at the new step.
    expect(waterSurfaceY(STEPS, 1500, 2, mid)).toBe(2 * T);
  });

  it("never jumps more than a sliver in one frame", () => {
    const mid = waterSurfaceY(STEPS, 750, 1) / T;
    expect(Math.abs(waterSurfaceY(STEPS, 16, 2, mid) - waterSurfaceY(STEPS, 0, 2, mid))).toBeLessThan(2);
  });
});

describe("which surface rows a level's reachability must be checked at", () => {
  it("a fixed surface: just that one", () => {
    expect(waterSurfaceRows({ kind: "fixed", surface: 4 })).toEqual([4]);
  });
  it("a tide: both low and high water", () => {
    expect(waterSurfaceRows(TIDE)).toEqual([6, 3]);
  });
  it("steps: every step, once", () => {
    expect(waterSurfaceRows(STEPS)).toEqual([7, 5, 2]);
    expect(waterSurfaceRows({ kind: "steps", surfaces: [5, 5, 2], moveMs: 100 })).toEqual([5, 2]);
  });
});

describe("validating a level's water", () => {
  it("accepts surfaces inside the map", () => {
    expect(waterProblems(LEVEL, { kind: "fixed", surface: 0 })).toEqual([]);
    expect(waterProblems(LEVEL, { kind: "fixed", surface: 8 })).toEqual([]);
    expect(waterProblems(LEVEL, TIDE)).toEqual([]);
    expect(waterProblems(LEVEL, STEPS)).toEqual([]);
  });

  it("rejects a surface outside the map", () => {
    expect(waterProblems(LEVEL, { kind: "fixed", surface: -1 })).not.toEqual([]);
    expect(waterProblems(LEVEL, { kind: "fixed", surface: 9 })).not.toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, high: -2 } as WaterDef)).not.toEqual([]);
    expect(waterProblems(LEVEL, { kind: "steps", surfaces: [5, 20], moveMs: 1000 })).not.toEqual([]);
  });

  it("a tide's high water must not be below its low water", () => {
    expect(waterProblems(LEVEL, { ...TIDE, low: 3, high: 6 } as WaterDef)).not.toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, low: 4, high: 4 } as WaterDef)).toEqual([]);
  });

  it("timings must be sensible: a full cycle, and a warning that fits in the low hold", () => {
    expect(waterProblems(LEVEL, { ...TIDE, riseMs: 0 } as WaterDef)).not.toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, lowMs: -1 } as WaterDef)).not.toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, warnMs: 5000 } as WaterDef)).not.toEqual([]);
    // A warning that fills the whole low hold would be missed at the very start (no rising edge): rejected.
    expect(waterProblems(LEVEL, { ...TIDE, warnMs: TIDE.lowMs } as WaterDef)).not.toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, warnMs: TIDE.lowMs - 1 } as WaterDef)).toEqual([]);
    expect(waterProblems(LEVEL, { ...TIDE, warnMs: 0 } as WaterDef)).toEqual([]);
    // ...and every allowed warning is heard on the first cycle too
    const ok = { ...TIDE, warnMs: TIDE.lowMs - 1 } as WaterDef;
    let starts = 0;
    for (let ms = 16; ms < tideCycleMs(ok as Extract<WaterDef, { kind: "tide" }>); ms += 16) if (tideWarningStarted(ok, ms - 16, ms)) starts++;
    expect(starts).toBe(1);
    expect(waterProblems(LEVEL, { kind: "steps", surfaces: [], moveMs: 1000 })).not.toEqual([]);
    expect(waterProblems(LEVEL, { kind: "steps", surfaces: [3], moveMs: 0 })).not.toEqual([]);
  });
});

describe("the water sandbox (preview only)", () => {
  const level = parseLevel(WATER_TEST_LEVEL);

  it("has a valid tide", () => {
    expect(WATER_TEST_DEF.kind).toBe("tide");
    expect(waterProblems(level, WATER_TEST_DEF)).toEqual([]);
  });

  it("is dry-reachable (the water-aware check lives with swim reachability)", () => {
    // No water is passed here: this only proves the sandbox map itself is sound.
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("is a preview sandbox, not a level", () => {
    expect(DEV_SANDBOXES).toContain("water");
    expect(PREVIEW_SANDBOXES).toContain("water");
    expect(LEVELS.some((l) => l.rows === WATER_TEST_LEVEL)).toBe(false);
  });
});

describe("with the preview off (the live game)", () => {
  it("no live level has water, so the water hook never reports any", () => {
    const live = levelsInPlay(false);
    expect(live).toHaveLength(LIVE_LEVEL_COUNT);
    for (const def of live) expect(def.water).toBeUndefined();
  });

  it("only the Lagoon's levels have water, and all of them do", () => {
    expect(LEVELS.filter((l) => l.water !== undefined).map((l) => l.id)).toEqual(LEVELS.filter((l) => l.world === "4").map((l) => l.id));
  });

  it("levelWater never builds water with the preview off, even for a def that has it", () => {
    expect(levelWater(STEPS, undefined, false)).toBeUndefined();
    expect(levelWater(undefined, WATER_TEST_DEF, false)).toBeUndefined();
    expect(levelWater(STEPS, WATER_TEST_DEF, true)).toEqual(STEPS);
    expect(levelWater(undefined, WATER_TEST_DEF, true)).toEqual(WATER_TEST_DEF);
    expect(levelWater(undefined, undefined, true)).toBeUndefined();
  });

  it("no water means no contact", () => {
    expect(NO_WATER).toEqual({ inWater: false, depth: 0, submerged: 0 });
  });
});

describe("the water's tint", () => {
  const level = parseLevel(["#####", "#P.^#", "#####"]);
  it("covers open cells and thorns (their art has gaps), but not solid blocks", () => {
    expect(waterTintedCell(level, 2, 1)).toBe(true);
    expect(waterTintedCell(level, 3, 1)).toBe(true);
    expect(waterTintedCell(level, 0, 1)).toBe(false);
    expect(waterTintedCell(level, 2, 2)).toBe(false);
  });
  it("leaves the swim rules alone: thorns are still not water to swim in", () => {
    expect(isWaterAt(level, 0, 3 * TILE_SIZE + 10, 1 * TILE_SIZE + 10)).toBe(false);
  });
});
