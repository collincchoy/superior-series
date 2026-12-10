import { describe, it, expect } from "vitest";
import {
  CHASE,
  chaseCameraLeft,
  chaseProblems,
  chaseUpdraftProblems,
  APPROACH_LOSS_MS,
  ESCAPE_MARGIN_PX,
  caughtByChase,
  chaseWarning,
  restartChase,
  startChase,
  stepChase,
  type ChaseDef,
  type ChaseState,
} from "../../lib/arni/chase.js";
import { worstChimneyMs, worstUpdraftEscapeMs } from "../../lib/arni/level/updraftLint.js";
import { windZones, WIND } from "../../lib/arni/wind.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { TILE_SIZE as T, VIEW_WIDTH } from "../../lib/arni/constants.js";
import { CHASE_TEST_LEVEL, CHASE_TEST_DEF } from "../../lib/arni/level/levels/chaseTestLevel.js";

const def: ChaseDef = { speed: 200, startDelayMs: 1000, startGapPx: 400, maxGapPx: 900, stopCol: 40 };

/** A chase that's already under way (Arni has moved). */
const going = (s: ChaseState): ChaseState => ({ ...s, waiting: false });

const run = (s: ChaseState, ms: number, arniX: number): ChaseState => {
  let c = s;
  for (let t = 0; t < ms; t += 16) c = stepChase(c, def, 16, arniX);
  return c;
};

describe("the chase", () => {
  it("starts a gap behind Arni and waits a moment before it comes", () => {
    const c = going(startChase(def, 1000));
    expect(c.front).toBe(600);
    expect(run(c, 900, 1000).front).toBe(600);
    expect(run(c, 2000, 1000).front).toBeGreaterThan(600);
  });

  it("then moves at its speed, and never back", () => {
    const c = run(going(startChase(def, 1000)), def.startDelayMs, 1000);
    const later = run(c, 1000, 1000);
    expect(later.front - c.front).toBeCloseTo(def.speed, -1);
    expect(run(later, 500, 0).front).toBeGreaterThanOrEqual(later.front);
  });

  it("keeps up when Arni races far ahead, so it's always close behind", () => {
    const c = run(going(startChase(def, 1000)), 2000, 2400);
    expect(2400 - c.front).toBeLessThanOrEqual(def.maxGapPx);
  });

  it("stops at the end of the chase", () => {
    const c = run(going(startChase(def, 1000)), 60000, 1000000);
    expect(c.front).toBe(def.stopCol * T);
  });

  it("catches Arni once his back edge is behind the front", () => {
    const c = { ...startChase(def, 1000), front: 700 };
    expect(caughtByChase(c, { left: 690, right: 740, top: 0, bottom: 78 })).toBe(true);
    expect(caughtByChase(c, { left: 710, right: 760, top: 0, bottom: 78 })).toBe(false);
  });

  it("starts over behind wherever Arni comes back", () => {
    const moved = run(going(startChase(def, 1000)), 5000, 3000);
    const again = restartChase(def, 2000);
    expect(again.front).toBe(2000 - def.startGapPx);
    expect(again.ms).toBe(0);
    expect(again.waiting).toBe(true);
    expect(moved.front).not.toBe(again.front);
  });
});

describe("waiting for Arni to move", () => {
  it("doesn't advance while Arni stands still", () => {
    const c = run(startChase(def, 1000, 500), 4000, 1000);
    expect(c.waiting).toBe(true);
    expect(c.front).toBe(600);
  });

  it("starts once Arni moves (sideways, or up and down)", () => {
    const a = stepChase(startChase(def, 1000, 500), def, 16, 1000 + CHASE.moveThresholdPx, 500);
    expect(a.waiting).toBe(false);
    expect(a.started).toBe(true);
    const b = stepChase(startChase(def, 1000, 500), def, 16, 1000, 500 - CHASE.moveThresholdPx);
    expect(b.waiting).toBe(false);
    const tiny = stepChase(startChase(def, 1000, 500), def, 16, 1002, 501);
    expect(tiny.waiting).toBe(true);
    expect(tiny.started).toBe(false);
  });

  it("measures from his feet: a size change (Mega) that keeps his feet put doesn't start it", () => {
    const feet = 500;
    // Mega regrow: the body's centre jumps, its bottom doesn't. Callers pass the bottom.
    const c = stepChase(startChase(def, 1000, feet), def, 16, 1000, feet);
    expect(c.waiting).toBe(true);
    expect(c.started).toBe(false);
  });

  it("flags the start for exactly one step (the RUN! cue)", () => {
    let c = stepChase(startChase(def, 1000, 500), def, 16, 1100, 500);
    expect(c.started).toBe(true);
    c = stepChase(c, def, 16, 1110, 500);
    expect(c.started).toBe(false);
  });

  it("then still gives its start delay before the front moves", () => {
    const c = run(stepChase(startChase(def, 1000, 500), def, 16, 1100, 500), 900, 1100);
    expect(c.front).toBe(600);
    expect(run(c, 600, 1100).front).toBeGreaterThan(600);
  });

  it("starts anyway after the cap, so it can't wait forever", () => {
    const c = run(startChase(def, 1000, 500), CHASE.maxWaitMs + 100, 1000);
    expect(c.waiting).toBe(false);
    expect(CHASE.maxWaitMs).toBeGreaterThanOrEqual(5000);
    expect(CHASE.maxWaitMs).toBeLessThanOrEqual(7000);
  });

  it("a respawn waits again, and the cap restarts", () => {
    const again = restartChase(def, 2000, 400);
    expect(again.waiting).toBe(true);
    expect(again.waitMs).toBe(0);
    expect(run(again, 3000, 2000).front).toBe(2000 - def.startGapPx);
  });
});

describe("chaseWarning (rumble and snow spray before the front shows)", () => {
  it("is nothing once the front is on screen", () => {
    expect(chaseWarning(100, 0)).toBe(0);
    expect(chaseWarning(0, 0)).toBe(0);
  });

  it("grows as the front nears the left edge", () => {
    const far = chaseWarning(-CHASE.warnRangePx + 10, 0);
    const mid = chaseWarning(-CHASE.warnRangePx / 2, 0);
    const near = chaseWarning(-20, 0);
    expect(far).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(mid);
    expect(near).toBeLessThanOrEqual(1);
  });

  it("is nothing once the front has stopped at the end of the chase", () => {
    const stopX = def.stopCol * T;
    expect(chaseWarning(stopX - 300, stopX + 2000, stopX)).toBe(0);
    expect(chaseWarning(stopX, stopX + 100, stopX)).toBe(0);
    expect(chaseWarning(stopX - 300, stopX + 100)).toBeGreaterThan(0);
  });

  it("is nothing when it is too far away to hear", () => {
    expect(chaseWarning(-CHASE.warnRangePx - 50, 0)).toBe(0);
  });

  it("measures from wherever the camera is", () => {
    expect(chaseWarning(1800, 2000)).toBeCloseTo(chaseWarning(-200, 0), 5);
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

describe("a chase down a slope (Avalanche Pass runs downhill)", () => {
  it("the front is a wall: it catches Arni by his column alone, however far down he is", () => {
    const c = { ...startChase(def, 1000), front: 700 };
    for (const [top, bottom] of [[0, 78], [900, 978], [2400, 2478]]) {
      expect(caughtByChase(c, { left: 690, right: 740, top, bottom })).toBe(true);
      expect(caughtByChase(c, { left: 710, right: 760, top, bottom })).toBe(false);
    }
  });

  it("starts when Arni drops from rest, and a fall adds nothing to the gap", () => {
    const fell = stepChase(startChase(def, 1000, 500), def, 16, 1000, 500 + CHASE.moveThresholdPx);
    expect(fell.waiting).toBe(false);
    const level = run(going(startChase(def, 1000, 500)), 3000, 1000);
    let falling = going(startChase(def, 1000, 500));
    for (let t = 0, i = 0; t < 3000; t += 16, i++) falling = stepChase(falling, def, 16, 1000, 500 + 20 * i);
    expect(falling.front).toBeCloseTo(level.front, 5);
  });
});

describe("an escape chimney in a chase", () => {
  // a chimney of `tiles` rows in column `col`, with a ledge to its right at the top
  const lvl = (tiles: number, col = 10) => {
    const rows: string[][] = [];
    const H = 20;
    for (let y = 0; y < H; y++) rows.push(".".repeat(40).split(""));
    const floor = H - 1;
    const top = floor - tiles;
    for (let y = top; y < floor; y++) rows[y][col] = "'";
    for (let y = top; y <= floor; y++) for (let x = col + 1; x < 40; x++) rows[y][x] = "#";
    rows[floor - 1][2] = "P";
    rows[top - 1][38] = "N";
    const base = rows.map((r) => r.join(""));
    base[floor] = "#".repeat(40);
    return parseLevel(base);
  };
  const zoneOf = (l: ReturnType<typeof lvl>) => windZones(l).filter((z) => z.dir === "up")[0];
  const d: ChaseDef = { ...def, stopCol: 36, speed: 190, maxGapPx: 760 };

  it("simulates the climb: in gusts it can take most of a cycle (arriving late in a gust), a steady wind only the rise", () => {
    const l = lvl(8);
    const gust = worstUpdraftEscapeMs(l, zoneOf(l), false);
    const steady = worstUpdraftEscapeMs(l, zoneOf(l), true);
    expect(gust).toBeGreaterThan(WIND.offMs + 1000);
    expect(steady).toBeLessThan(1600);
    expect(steady).toBeGreaterThan(900);
    expect(worstUpdraftEscapeMs(lvl(4), zoneOf(lvl(4)), true)).toBeLessThan(steady);
  });

  it("the rule: lead needed = speed x (worst escape + the time lost on the approach) + a margin, within the chase's max gap", () => {
    expect(APPROACH_LOSS_MS).toBe(1500);
    expect(ESCAPE_MARGIN_PX).toBe(128);
    const l = lvl(8);
    const worst = worstChimneyMs(l, zoneOf(l), true);
    const needed = (190 * (worst + APPROACH_LOSS_MS)) / 1000 + ESCAPE_MARGIN_PX;
    expect(chaseUpdraftProblems(l, { ...d, maxGapPx: Math.ceil(needed) }, true)).toEqual([]);
    expect(chaseUpdraftProblems(l, { ...d, maxGapPx: Math.floor(needed) - 2 }, true).join()).toMatch(/updraft/);
  });

  it("gusting chimney is not fair for a kid; a steady one is", () => {
    const l = lvl(8);
    expect(chaseUpdraftProblems(l, d, false).join()).toMatch(/updraft/);
    expect(chaseUpdraftProblems(l, d, true)).toEqual([]);
    expect(chaseUpdraftProblems(l, { ...d, steadyUpdrafts: true })).toEqual([]);
  });

  it("ignores a chimney past where the front stops, and a level without one", () => {
    expect(chaseUpdraftProblems(lvl(8, 30), { ...d, stopCol: 20, maxGapPx: 100 })).toEqual([]);
    expect(chaseUpdraftProblems(parseLevel(["P.......N.", "##########"]), d)).toEqual([]);
  });
});
