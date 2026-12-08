import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { cutieProblems, findCutie, mainDoor } from "../../lib/arni/cutie.js";
import { findNest } from "../../lib/arni/goal.js";

// The Keep's levels, as designed in docs/arni-keep-levels.md (section 4).
const R = jumpReach();
const key = (tx: number, ty: number) => `${tx},${ty}`;
const at = (level: Level, kind: string) => level.spawns.filter((s) => s.kind === kind).map((s) => [s.tx, s.ty]);
/** The same level with every fainting goat taken out. */
const withoutGoats = (rows: readonly string[]) => parseLevel(rows.map((r) => r.replace(/Z/g, ".")));

describe("K1: The Goat Trail (w3b-1)", () => {
  const def = levelById("w3b-1")!;
  const level = parseLevel(def.rows);

  it("is 132 × 36: a trail, a cliff shaft, then the bridge and courtyard", () => {
    expect([level.width, level.height]).toEqual([132, 36]);
  });

  it("has its eggs, checkpoints, claws and nest where the design puts them", () => {
    expect(at(level, "egg")).toEqual([[128, 3], [83, 7], [35, 28]]);
    expect(at(level, "checkpoint").sort((a, b) => a[0] - b[0])).toEqual([[51, 33], [91, 20], [99, 10], [115, 7]]);
    expect(level.amberContents[key(85, 28)]).toBe("claws");
    expect(findNest(level)).toEqual({ tx: 127, ty: 7 });
  });

  it("Cutie waits above the courtyard, and the guard's door is in front of the nest", () => {
    expect(findCutie(level)).toEqual({ tx: 115, ty: 1 });
    expect(mainDoor(level)).toEqual({ tx: 122, ty: 7 });
    expect(cutieProblems(level, R)).toEqual([]);
  });

  it("everything can be reached", () => {
    expect(unreachableThings(level, R)).toEqual([]);
  });

  it("the goats are the way across pen 1: without them, nothing past it can be reached", () => {
    const cells = reachableCells(withoutGoats(def.rows), R);
    expect(cells.has(key(51, 33))).toBe(false);
    expect(cells.has(key(127, 7))).toBe(false);
  });

  it("without claws, everything but the claws egg on the wall top can still be reached", () => {
    const cells = reachableCells(level, R);
    expect(cells.has(key(83, 7))).toBe(false);
    expect(cells.has(key(127, 7))).toBe(true);
    expect(cells.has(key(115, 1))).toBe(true);
    expect(cells.has(key(35, 28))).toBe(true);
  });
});
