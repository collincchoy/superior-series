import { describe, it, expect } from "vitest";
import { levelById, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { updraftProblems, worstUpdraftEscapeMs } from "../../lib/arni/level/updraftLint.js";
import { levelBudgetProblems, levelScreens } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { chaseProblems, chaseUpdraftProblems, APPROACH_LOSS_MS } from "../../lib/arni/chase.js";
import { windZones, WIND } from "../../lib/arni/wind.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { findSecretExit } from "../../lib/arni/goal.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";

const def = levelById("w3-4")!;
const level = parseLevel(levelRows(def, true));
const chase = def.chase!;

/** The top of the mountain in a column: where the unbroken rock rising from the bottom ends (ledges, ambers and slabs above it don't count). */
function surface(l: Level, tx: number): number {
  let ty = l.height;
  while (ty > 0 && l.tiles[ty - 1][tx] !== null && !TILE_PROPS[l.tiles[ty - 1][tx]!].wind) ty--;
  return ty;
}

const zones = windZones(level).filter((z) => z.dir === "up");
const chimney = zones[0];
const chimneyCol = chimney.left / T;

describe("Avalanche Pass (w3-4): a stepped downhill run, then an escape chimney", () => {
  it("runs down a staircase: at least 6 steps down of 2 or more rows, never climbing before the chimney's foot", () => {
    let drops = 0;
    let prev = surface(level, 0);
    const start = prev;
    for (let tx = 1; tx < chimneyCol - 1; tx++) {
      const s = surface(level, tx);
      expect(s, `column ${tx} climbs from ${prev} to ${s}`).toBeGreaterThanOrEqual(prev - 0);
      if (s - prev >= 2) drops++;
      prev = s;
    }
    expect(drops).toBeGreaterThanOrEqual(6);
    // the bottom of the run is well below the start
    expect(prev - start).toBeGreaterThanOrEqual(15);
  });

  it("the start is the high point and the nest's floor is below the chimney's top", () => {
    const start = level.playerStart;
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];
    expect(start.ty).toBeLessThan(nest.ty - 8);
    // the chimney lifts him out of the valley onto a ridge higher than the last steps down to the nest
    expect(chimney.top / T).toBeLessThan(nest.ty);
  });

  it("has one escape chimney: an updraft 6 to 10 rows tall, after the downhill, before the safe ground", () => {
    expect(zones).toHaveLength(1);
    const rows = (chimney.bottom - chimney.top) / T;
    expect(rows).toBeGreaterThanOrEqual(6);
    expect(rows).toBeLessThanOrEqual(WIND.maxUpdraftTiles);
    expect(chimneyCol).toBeGreaterThan(80);
    expect(chimneyCol).toBeLessThan(chase.stopCol - 20);
    expect(updraftProblems(level)).toEqual([]);
  });

  it("the chimney is a steady updraft (no lull), and a kid who lost 1.5 s on the approach still gets up ahead of the avalanche", () => {
    expect(chase.steadyUpdrafts).toBe(true);
    expect(chaseUpdraftProblems(level, chase)).toEqual([]);
    // the same chimney in gusts would not be fair: that is why it is steady
    expect(chaseUpdraftProblems(level, { ...chase, steadyUpdrafts: false }).length).toBeGreaterThan(0);
    const worst = worstUpdraftEscapeMs(level, chimney, true);
    expect((chase.speed * (worst + APPROACH_LOSS_MS)) / 1000).toBeLessThan(chase.maxGapPx - 128);
  });

  it("keeps the last stretch before the chimney's foot clear of foes, and no foe waits just behind a checkpoint", () => {
    const foes = level.spawns.filter((s) => placedMinions({ ...level, spawns: [s] }) > 0);
    expect(foes.filter((s) => s.tx >= chimneyCol - 10 && s.tx < chimneyCol)).toEqual([]);
    const cps = level.spawns.filter((s) => s.kind === "checkpoint");
    for (const c of cps) expect(foes.filter((s) => s.tx < c.tx && c.tx - s.tx < 6), `behind the checkpoint at ${c.tx}`).toEqual([]);
  });

  it("holds a long level's minions (16 to 26), on the way, and has foes in every stretch of the run", () => {
    const n = placedMinions(level);
    expect(n).toBeGreaterThanOrEqual(16);
    expect(n).toBeLessThanOrEqual(26);
    expect(n / levelScreens(level)).toBeGreaterThanOrEqual(1.5);
    const foes = level.spawns.filter((s) => s.kind !== "coin" && s.kind !== "egg" && s.kind !== "checkpoint" && s.kind !== "nest" && s.kind !== "secretExit" && s.kind !== "icicle");
    for (let from = 18; from + 30 <= chase.stopCol; from += 30) {
      expect(foes.filter((s) => s.tx >= from && s.tx < from + 30 && placedMinions({ ...level, spawns: [s] }) > 0).length, `columns ${from}-${from + 30}`).toBeGreaterThanOrEqual(2);
    }
  });

  it("has thin ice on the way, over thorns, and a hazard tile; the budget has nothing to say", () => {
    const kinds = new Set<string>();
    for (const row of level.tiles) for (const k of row) if (k) kinds.add(k);
    for (const k of ["thinIce", "thorns", "ice", "windUp", "windRight"]) expect(kinds.has(k), k).toBe(true);
    expect(levelBudgetProblems(def, level)).toEqual([]);
  });

  it("keeps its 3 eggs, a power it uses soon after, and the avalanche stops before the nest", () => {
    expect(level.spawns.filter((s) => s.kind === "egg")).toHaveLength(3);
    expect(chaseProblems(level, chase)).toEqual([]);
    const powers = Object.keys(level.amberContents).map((k) => level.amberContents[k]);
    expect(powers).toContain("fire");
    expect(powers).toContain("sword");
    // the first power comes before a good run of foes
    const fire = Object.keys(level.amberContents).filter((k) => level.amberContents[k] === "fire")[0];
    const fx = Number(fire.split(",")[0]);
    expect(level.spawns.filter((s) => s.tx > fx && s.tx < fx + 40 && placedMinions({ ...level, spawns: [s] }) > 0).length).toBeGreaterThanOrEqual(3);
  });

  it("everything can be reached, and the slam opens nothing early", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
    expect(slamOpens(level)).toEqual([]);
  });

  it("the secret goat climb is still past the nest, up and away, with the cave at the summit", () => {
    const exit = findSecretExit(level)!;
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];
    expect(exit).not.toBeNull();
    expect(exit.tx).toBeGreaterThan(chase.stopCol);
    expect(nest.ty - exit.ty).toBeGreaterThanOrEqual(8);
    expect(exit.tx - nest.tx).toBeGreaterThanOrEqual(20);
    expect(def.secretExit).toEqual({ to: "w3b-1" });
  });
});
