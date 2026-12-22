import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, reachableCells, unreachableThings, abilitiesInReach } from "../../lib/arni/level/reachability.js";
import { findNest } from "../../lib/arni/goal.js";

// K3 as designed in docs/arni-keep-levels.md (section 4, and the section 8 checks).
const R = jumpReach();
const key = (tx: number, ty: number) => `${tx},${ty}`;
const at = (level: Level, kind: string) => level.spawns.filter((s) => s.kind === kind).map((s) => [s.tx, s.ty]);
const byColumn = (cells: number[][]) => [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
/** The same level with every fainting goat taken out. */
const withoutGoats = (rows: readonly string[]) => parseLevel(rows.map((r) => r.replace(/Z/g, ".")));

describe("K3: The Screaming Tower (w3b-3)", () => {
  const def = levelById("w3b-3")!;
  const level = parseLevel(def.rows);

  it("is 64 × 60: tower A, the battlements, then tower B", () => {
    expect([level.width, level.height]).toEqual([64, 60]);
  });

  it("has its eggs, checkpoints, wings and nest where the design puts them", () => {
    expect(byColumn(at(level, "egg"))).toEqual([[2, 31], [28, 26], [44, 22]]);
    expect(byColumn(at(level, "checkpoint"))).toEqual([[16, 30], [51, 29]]);
    expect(level.amberContents[key(25, 27)]).toBe("wings");
    expect(findNest(level)).toEqual({ tx: 46, ty: 6 });
  });

  it("the belfry has its key, locked door, switch and gate", () => {
    expect(at(level, "key")).toEqual([[44, 27]]);
    expect(at(level, "switch")).toEqual([[60, 34]]);
    for (let ty = 31; ty <= 34; ty++) expect(level.tiles[ty][55]).toBe("lockedDoor");
    for (let ty = 26; ty <= 29; ty++) expect(level.tiles[ty][54]).toBe("switchGate");
  });

  it("has a Screamer on ledge 2, a ram on the battlements, and no claws", () => {
    expect(at(level, "screamer")).toEqual([[2, 36]]);
    expect(at(level, "billyRam")).toEqual([[27, 30]]);
    expect(Object.values(level.amberContents)).not.toContain("claws");
  });

  it("the goats sit where the stairs and the shaft need them", () => {
    const goats = at(level, "fainter");
    // Brace stair: the lower three on the near (right) tile of their perch; the top one in the Screamer's reach.
    for (const g of [[15, 45], [13, 43], [10, 41], [7, 39]]) expect(goats).toContainEqual(g);
  });

  it("the shaft is three goat jumps with open air between sides, and a rest floor halfway", () => {
    const goats = at(level, "fainter").filter(([x]) => x >= 55);
    expect(goats.sort((a, b) => b[1] - a[1])).toEqual([[60, 26], [57, 23], [60, 9]]);
    // Each shelf is two brambles with at least two columns of open air to the next, so none hangs over the one below.
    for (const [x0, ty] of [[60, 27], [56, 24], [60, 10]]) {
      for (let tx = 55; tx <= 61; tx++) expect(level.tiles[ty][tx] === "thorns", `${tx},${ty}`).toBe(tx === x0 || tx === x0 + 1);
    }
    // The rest floor spans the shaft (jump up through it), with a pair of kids on it.
    for (let tx = 55; tx <= 61; tx++) expect(level.tiles[21][tx]).toBe("branch");
    expect(byColumn(at(level, "kid").filter(([x]) => x >= 55))).toEqual([[57, 20], [58, 20]]);
    // Brambles are only under the three goats.
    const brambles = level.tiles.slice(6, 28).reduce((n, row) => n + row.slice(55, 62).filter((t) => t === "thorns").length, 0);
    expect(brambles).toBe(6);
  });

  it("tower A's kids are up on safe ledge 1, on the way, with a gem box left in their old corner", () => {
    expect(byColumn(at(level, "kid").filter(([x]) => x < 24))).toEqual([[19, 46], [21, 46]]);
    // An optional coin amber, three tiles over the floor so Arni can bonk it from below.
    expect(level.tiles[54][20]).toBe("amber");
    expect(level.amberContents[key(20, 54)]).toBeUndefined();
    for (const ty of [55, 56, 57]) expect(level.tiles[ty][20]).toBeNull();
    expect(level.tiles[58][20]).toBe("ground");
  });

  it("everything can be reached", () => {
    expect(unreachableThings(level, R)).toEqual([]);
    expect(abilitiesInReach(level, R).has("wings")).toBe(true);
  });

  it("the goats are the stair: without them, nothing above stair 1 can be reached", () => {
    const cells = reachableCells(withoutGoats(def.rows), R, new Set(["wings"]));
    expect(cells.has(key(20, 46))).toBe(false); // safe ledge 1
    expect(cells.has(key(2, 36))).toBe(false); // safe ledge 2
    expect(cells.has(key(2, 31))).toBe(false); // egg 1
    expect(cells.has(key(18, 30))).toBe(false); // the exit scaffold
    expect(cells.has(key(46, 6))).toBe(false); // the nest
  });

  it("tower B can't be reached without wings (the glide)", () => {
    const tower = [key(45, 34), key(51, 29), key(44, 27), key(44, 22), key(46, 6)];
    const without = reachableCells(level, R);
    const winged = reachableCells(level, R, new Set(["wings"]));
    for (const c of tower) {
      expect(without.has(c), c).toBe(false);
      expect(winged.has(c), c).toBe(true);
    }
    expect(without.has(key(30, 30))).toBe(true); // the battlements' far end, where the glide starts (no checkpoint: the 35-tile rule leaves room for only (16, 30) and (51, 29))
  });
});
