import { describe, it, expect } from "vitest";
import {
  CHASE,
  chaseCameraLeft,
  chaseProblems,
  caughtByChase,
  restartChase,
  startChase,
  stepChase,
  type ChaseDef,
  type ChaseState,
} from "../../lib/arni/chase.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { TILE_SIZE as T, VIEW_WIDTH } from "../../lib/arni/constants.js";
import { CHASE_TEST_LEVEL, CHASE_TEST_DEF } from "../../lib/arni/level/levels/chaseTestLevel.js";

const def: ChaseDef = { speed: 200, startDelayMs: 1000, startGapPx: 400, maxGapPx: 900, stopCol: 40 };

const run = (s: ChaseState, ms: number, arniX: number): ChaseState => {
  let c = s;
  for (let t = 0; t < ms; t += 16) c = stepChase(c, def, 16, arniX);
  return c;
};

describe("the chase", () => {
  it("starts a gap behind Arni and waits a moment before it comes", () => {
    const c = startChase(def, 1000);
    expect(c.front).toBe(600);
    expect(run(c, 900, 1000).front).toBe(600);
    expect(run(c, 2000, 1000).front).toBeGreaterThan(600);
  });

  it("then moves at its speed, and never back", () => {
    const c = run(startChase(def, 1000), def.startDelayMs, 1000);
    const later = run(c, 1000, 1000);
    expect(later.front - c.front).toBeCloseTo(def.speed, -1);
    expect(run(later, 500, 0).front).toBeGreaterThanOrEqual(later.front);
  });

  it("keeps up when Arni races far ahead, so it's always close behind", () => {
    const c = run(startChase(def, 1000), 2000, 2400);
    expect(2400 - c.front).toBeLessThanOrEqual(def.maxGapPx);
  });

  it("stops at the end of the chase", () => {
    const c = run(startChase(def, 1000), 60000, 1000000);
    expect(c.front).toBe(def.stopCol * T);
  });

  it("catches Arni once his back edge is behind the front", () => {
    const c = { ...startChase(def, 1000), front: 700 };
    expect(caughtByChase(c, { left: 690, right: 740, top: 0, bottom: 78 })).toBe(true);
    expect(caughtByChase(c, { left: 710, right: 760, top: 0, bottom: 78 })).toBe(false);
  });

  it("starts over behind wherever Arni comes back", () => {
    const moved = run(startChase(def, 1000), 5000, 3000);
    const again = restartChase(def, 2000);
    expect(again.front).toBe(2000 - def.startGapPx);
    expect(again.ms).toBe(0);
    expect(moved.front).not.toBe(again.front);
  });
});

describe("the camera in a chase", () => {
  it("doesn't look back past the front: the chaser sits at the left edge", () => {
    expect(chaseCameraLeft(5000)).toBe(5000 - CHASE.cameraBehindPx);
    expect(chaseCameraLeft(100)).toBe(0);
    expect(CHASE.cameraBehindPx).toBeLessThan(VIEW_WIDTH / 3);
  });
});

describe("chaseProblems (level checks for chase levels)", () => {
  it("a fair chase is slower than Arni runs", () => {
    const l = parseLevel(["P.......N.", "##########"]);
    expect(chaseProblems(l, { ...def, stopCol: 6, speed: TUNING.runSpeed }).join()).toMatch(/too fast/);
    expect(chaseProblems(l, { ...def, stopCol: 6 })).toEqual([]);
  });

  it("every locked door has a key in front of it (no running back for one)", () => {
    const behind = parseLevel(["......L...", ".q.P..L..N", "##########"]);
    expect(chaseProblems(behind, { ...def, stopCol: 7 }).join()).toMatch(/key/);
    const ahead = parseLevel(["......L...", "...Pq.L..N", "##########"]);
    expect(chaseProblems(ahead, { ...def, stopCol: 7 })).toEqual([]);
  });

  it("nothing to collect behind the start", () => {
    const l = parseLevel(["..........", "E..P.....N", "##########"]);
    expect(chaseProblems(l, { ...def, stopCol: 7 }).join()).toMatch(/behind/);
  });

  it("the chase stops before the goal nest", () => {
    const l = parseLevel(["..........", "...P...N..", "##########"]);
    expect(chaseProblems(l, { ...def, stopCol: 9 }).join()).toMatch(/nest/);
  });

  it("the chase sandbox passes, and everything in it is within reach", () => {
    expect(chaseProblems(parseLevel(CHASE_TEST_LEVEL), CHASE_TEST_DEF)).toEqual([]);
    expect(unreachableThings(parseLevel(CHASE_TEST_LEVEL), jumpReach())).toEqual([]);
  });
});
