import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { levelBudgetProblems, MIN_CHECKPOINT_GAP } from "../../lib/arni/level/budget.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { BREATH } from "../../lib/arni/iceBreath.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

/** Milestone 7.6 C2a: Snowy Foothills and The Big Climb, retuned to the level budget. */

const load = (id: string): Level => parseLevel(levelById(id)!.rows);
const amberAt = (l: Level, power: string) =>
  Object.keys(l.amberContents)
    .filter((k) => l.amberContents[k] === power)
    .map((k) => {
      const [tx, ty] = k.split(",").map(Number);
      return { tx, ty };
    });
const eggs = (l: Level) => l.spawns.filter((s) => s.kind === "egg");
const snowAt = (l: Level, tx: number, ty: number) => l.tiles[ty]?.[tx] === "snow";

describe("Snowy Foothills (w3-1): snow and the dig claws", () => {
  const l = load("w3-1");

  it("meets the level budget", () => {
    expect(levelBudgetProblems(levelById("w3-1")!, l)).toEqual([]);
    expect(placedMinions(l)).toBeGreaterThanOrEqual(10);
  });

  it("hands out dig claws, near the start, and no fire roar to compete with them", () => {
    const dig = amberAt(l, "dig");
    expect(dig).toHaveLength(1);
    expect(dig[0].tx - l.playerStart.tx).toBeLessThanOrEqual(10);
    expect(amberAt(l, "fire")).toHaveLength(0);
  });

  it("introduces snow: a drift of diggable snow holds an egg, within a screen of the dig claws", () => {
    const dig = amberAt(l, "dig")[0];
    const buried = eggs(l).filter((e) => {
      // an egg is buried when snow is on its left or right side and above it
      const sides = [snowAt(l, e.tx - 1, e.ty) || snowAt(l, e.tx + 1, e.ty), snowAt(l, e.tx, e.ty - 1)];
      return sides[0] && sides[1];
    });
    expect(buried).toHaveLength(1);
    expect(Math.abs(buried[0].tx - dig.tx)).toBeLessThanOrEqual(20);
    expect(TILE_PROPS.snow.diggable).toBe(true);
  });

  it("the drift can be jumped over (two tiles high), so the claws are a want, never a need", () => {
    const egg = eggs(l).filter((e) => snowAt(l, e.tx, e.ty - 1))[0];
    // find the top of the snow column above the egg, and check it is at most 2 tiles tall
    let top = egg.ty;
    while (snowAt(l, egg.tx, top - 1)) top--;
    expect(egg.ty - top + 1).toBeLessThanOrEqual(3);
    expect(snowAt(l, egg.tx, top - 1)).toBe(false);
  });
});

describe("The Big Climb (w3-2): more foes, a hazard, spaced checkpoints and claws from the start", () => {
  const l = load("w3-2");

  it("meets the level budget", () => {
    expect(levelBudgetProblems(levelById("w3-2")!, l)).toEqual([]);
    expect(placedMinions(l)).toBeGreaterThanOrEqual(10);
  });

  it("has a hazard tile", () => {
    const hazards = l.tiles.reduce((n, row) => n + row.filter((k) => k !== null && TILE_PROPS[k].hazard).length, 0);
    expect(hazards).toBeGreaterThan(0);
  });

  it("has checkpoints at least a budget gap apart, and still two or more", () => {
    const rows = l.spawns.filter((s) => s.kind === "checkpoint").map((s) => s.ty).sort((a, b) => a - b);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < rows.length; i++) expect(rows[i] - rows[i - 1]).toBeGreaterThanOrEqual(MIN_CHECKPOINT_GAP);
  });

  it("hands out the claws first, over the start ledges, and ice breath further up with foes still ahead to freeze", () => {
    const claws = amberAt(l, "claws");
    const breath = amberAt(l, "iceBreath");
    expect(claws).toHaveLength(1);
    expect(breath).toHaveLength(1);
    // Rows grow downward: the claws are within a few rows of the start, below the icy ledge.
    expect(l.playerStart.ty - claws[0].ty).toBeLessThanOrEqual(5);
    expect(breath[0].ty).toBeLessThan(claws[0].ty);
    const ahead = l.spawns.filter((s) => isEnemyKind(s.kind) && s.ty < breath[0].ty);
    expect(ahead.length).toBeGreaterThanOrEqual(3);
  });

  it("an egg waits in a closed alcove just above the icy ledge: a claw climb up the left wall (or a charged jump) reaches it", () => {
    const f = l.spawns.filter((s) => s.kind === "frostling" && l.tiles[s.ty + 1]?.[s.tx] === "ice" && s.ty > 40)[0];
    expect(f).toBeDefined();
    // the egg is above the Frostling, 3 or 4 rows up, within the puff's reach to the side
    const egg = eggs(l).filter((e) => e.ty < f.ty && f.ty - e.ty <= 4 && Math.abs(e.tx - f.tx) <= BREATH.rangePx / TILE_SIZE + 4)[0];
    expect(egg).toBeDefined();
    // its floor is a one-way branch (jump up through it), with a roof overhead and a wall on its open side
    expect(l.tiles[egg.ty + 1][egg.tx]).toBe("branch");
    expect(l.tiles[egg.ty - 2][egg.tx]).toBe("ground");
    // the left wall is bare from the ice up to the egg, with room to climb past the end of the alcove's floor
    for (let ty = egg.ty; ty <= f.ty; ty++) {
      expect(l.tiles[ty][1]).toBe("ground");
      expect([l.tiles[ty][2], l.tiles[ty][3]]).toEqual([null, null]);
    }
  });

  it("keeps its 3 eggs", () => {
    expect(eggs(l)).toHaveLength(3);
  });
});

describe("every amber in w3-1 and w3-2 can be bonked", () => {
  for (const id of ["w3-1", "w3-2"]) {
    it(`${id}: free air above each amber for its bubble, and a standing spot 2-3 rows below with open air between`, () => {
      const l = load(id);
      const keys = Object.keys(l.amberContents);
      expect(keys.length).toBeGreaterThan(0);
      for (const k of keys) {
        const [tx, ty] = k.split(",").map(Number);
        expect(l.tiles[ty - 1]?.[tx], `${id} amber ${k}: cell above`).toBeNull();
        const stands = [2, 3].filter((d) => {
          const s = ty + d;
          const below = l.tiles[s + 1]?.[tx];
          const airBetween = l.tiles[ty + 1]?.[tx] === null && l.tiles[s]?.[tx] === null;
          return airBetween && below !== null && below !== undefined && TILE_PROPS[below].standable;
        });
        expect(stands.length, `${id} amber ${k}: a stand cell 2-3 rows below`).toBeGreaterThan(0);
      }
    });
  }
});
