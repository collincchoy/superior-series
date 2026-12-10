import { describe, it, expect } from "vitest";
import { findArenas } from "../../lib/arni/arena.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { MAX_CHEER_BABIES, roofCrewSpots } from "../../lib/arni/airshipRoof.js";
import { stageEntry } from "../../lib/arni/bossStages.js";
import { STAGE_HOOKS } from "../../lib/arni/scenes/systems/stageHooks.js";

const level = parseLevel(LEVELS.find((l) => l.id === "w5-5")!.rows);
const roof = findArenas(level)[1];

describe("the roof's cheering crew", () => {
  it("Rocco's egg is always there, in the middle, with a baby for each hatched baby up to a few", () => {
    for (const n of [0, 1, 3, 4, 9]) {
      const spots = roofCrewSpots(roof, n);
      const babies = spots.filter((s) => s.kind === "baby");
      expect(spots.filter((s) => s.kind === "egg")).toHaveLength(1);
      expect(babies).toHaveLength(Math.min(n, MAX_CHEER_BABIES));
    }
    expect(MAX_CHEER_BABIES).toBeLessThanOrEqual(4);
    const egg = roofCrewSpots(roof, 2).find((s) => s.kind === "egg")!;
    expect(egg.x).toBeCloseTo(((roof.gateTx + roof.rightTx + 1) / 2) * T, 0);
  });

  it("stands on the roof's floor line, inside the arena, each in its own place", () => {
    const spots = roofCrewSpots(roof, MAX_CHEER_BABIES);
    const xs = new Set<number>();
    for (const s of spots) {
      expect(s.bottom).toBe((roof.floorTy + 1) * T);
      expect(s.x).toBeGreaterThan((roof.leftTx + 0.5) * T);
      expect(s.x).toBeLessThan((roof.rightTx + 0.5) * T);
      xs.add(s.x);
    }
    expect(xs.size).toBe(spots.length);
    // far enough apart not to overlap (a baby is ~64 px)
    const sorted = [...xs].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(80);
  });

  it("keeps clear of where Arni is set down as the stage opens", () => {
    const entry = stageEntry(roof);
    for (const s of roofCrewSpots(roof, MAX_CHEER_BABIES)) expect(Math.abs(s.x - entry.x)).toBeGreaterThanOrEqual(120);
  });

  it("is the same every time (no randomness in where they stand)", () => {
    expect(roofCrewSpots(roof, 3)).toEqual(roofCrewSpots(roof, 3));
  });

  it("only the roof's hook cheers", () => {
    expect(STAGE_HOOKS.roof.cheer).toBeTypeOf("function");
    expect(STAGE_HOOKS.deck.cheer).toBeUndefined();
  });
});
