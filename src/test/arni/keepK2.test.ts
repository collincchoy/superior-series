import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { enoughKeys } from "../../lib/arni/mechanisms.js";
import { findNest } from "../../lib/arni/goal.js";

// K2 as designed in docs/arni-keep-levels.md (section 4, "K2: The Ram Halls").
const R = jumpReach();
const key = (tx: number, ty: number) => `${tx},${ty}`;
const at = (level: Level, kind: string) =>
  level.spawns
    .filter((s) => s.kind === kind)
    .map((s) => [s.tx, s.ty])
    .sort((a, b) => a[0] - b[0]);
/** The same level with every fainting goat taken out. */
const withoutGoats = (rows: readonly string[]) => parseLevel(rows.map((r) => r.replace(/Z/g, ".")));

describe("K2: The Ram Halls (w3b-2)", () => {
  const def = levelById("w3b-2")!;
  const level = parseLevel(def.rows);

  it("is 150 × 35: halls, the Low Hall, a tower, a chute and a lift", () => {
    expect([level.width, level.height]).toEqual([150, 35]);
  });

  it("has its eggs, checkpoints, ambers and nest where the design puts them", () => {
    expect(at(level, "egg")).toEqual([[59, 10], [79, 27], [119, 22]]);
    expect(at(level, "checkpoint")).toEqual([[37, 27], [77, 9], [138, 9]]);
    expect(level.amberContents[key(9, 24)]).toBe("pound");
    expect(level.amberContents[key(90, 24)]).toBe("heart");
    expect(level.amberContents[key(121, 24)]).toBe("fire");
    expect(findNest(level)).toEqual({ tx: 145, ty: 7 });
  });

  it("has two keys for its two doors, and a switch for the lift's gate", () => {
    expect(at(level, "key")).toEqual([[122, 4], [126, 27]]);
    expect(at(level, "switch")).toEqual([[128, 27]]);
    expect(enoughKeys(level)).toBe(true);
  });

  it("everything can be reached", () => {
    expect(unreachableThings(level, R)).toEqual([]);
  });

  it("no movement power is needed for anything", () => {
    const cells = reachableCells(level, R);
    for (const [tx, ty] of [[59, 10], [79, 27], [119, 22], [122, 4], [126, 27], [145, 7]]) {
      expect(cells.has(key(tx, ty)), `(${tx}, ${ty})`).toBe(true);
    }
  });

  // (The model ignores walls, so it walks over the upper hall's dead-end wall
  // to the landing; the bramble pen really needs its goats too, by hand.)
  it("key 1 and egg 1 need goats", () => {
    const cells = reachableCells(withoutGoats(def.rows), R);
    expect(cells.has(key(122, 4))).toBe(false);
    expect(cells.has(key(59, 10))).toBe(false);
  });

  it("the Low Hall is the only way on: its drop hole, ram pen and rising slab are where the design puts them", () => {
    expect(at(level, "billyRam")).toEqual([[34, 27], [54, 32], [126, 9]]);
    expect(at(level, "fainter")).toEqual([[48, 32], [63, 15], [108, 27], [111, 27], [114, 27], [117, 27], [118, 9]]);
    expect(at(level, "platformV")).toEqual([[57, 32], [131, 15], [131, 19], [131, 23], [131, 27], [134, 13], [134, 17], [134, 21], [134, 25]].sort((a, b) => a[0] - b[0]));
    expect(def.rows[28].slice(40, 42)).toBe("..");
    expect(def.rows[30].slice(47, 50)).toBe("...");
  });

  it("the tower's first ledge reaches the Screamer's ledge in two normal jumps (a 4-row, 3-column charged jump was too hard)", () => {
    // L1 (row 24, x 62–66) → a one-way step (row 22, x 67–68) → L2 (row 20, x 70–75, the Screamer's ledge).
    const kind = (x: number, y: number) => level.tiles[y][x];
    for (let x = 62; x <= 66; x++) expect(kind(x, 24), `L1 ${x}`).toBe("ground");
    for (let x = 70; x <= 75; x++) expect(kind(x, 20), `L2 ${x}`).toBe("ground");
    for (let x = 67; x <= 68; x++) expect(kind(x, 22), `step ${x}`).toBe("branch");
    expect(at(level, "screamer")).toContainEqual([72, 19]);
    const standL1 = 23, standStep = 21, standL2 = 19;
    expect(standL1 - standStep).toBeLessThanOrEqual(R.rise);
    expect(standStep - standL2).toBeLessThanOrEqual(R.rise);
    expect(68 - 66).toBeLessThanOrEqual(R.across); // L1's right end to the step
    expect(70 - 68).toBeLessThanOrEqual(R.across); // the step to L2
  });
});
