import { describe, it, expect } from "vitest";
import { headroomProblems } from "../../lib/arni/level/headroomLint.js";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { waterSurfaceRows } from "../../lib/arni/water.js";

const types = (rows: string[]) => headroomProblems(parseLevel(rows)).map((p) => `${p.type} ${p.tx0}-${p.tx1},${p.ty}`);

describe("the headroom lint (Arni is 1.22 tiles tall standing, 0.7 crouched)", () => {
  it("finds nothing where every stand cell has two clear rows", () => {
    expect(types(["..........", "..........", "P.........", "##########"])).toEqual([]);
  });

  it("a one-row tunnel open at both ends is a crawl tunnel (allowed)", () => {
    expect(types(["..........", "..........", "..........", "...####...", "P.........", "##########"])).toEqual(["tunnel 3-6,4"]);
  });

  it("a one-row gap under snow is a dug tunnel only where the dig claws are in reach; otherwise it is judged as any other gap", () => {
    expect(types(["..........", "..........", "..........", "...****...", "P.........", "##########"])).toEqual(["tunnel 3-6,4"]); // crawlable, but not "dug"
    expect(types(["..........", "..........", "..........", "...*******", "P......*.#", "##########"].map((r, i) => (i === 4 ? "P.....#..#" : r)))).not.toContain("dug");
    expect(types(["..........", "..........", ".d........", "...****...", "P.........", "##########"])).toEqual(["dug 3-6,4"]);
  });

  it("a cramped dead end with nothing in it is a harmless nook; with an egg in it, it is needed", () => {
    expect(types(["..........", "..........", "..........", ".....#####", "P.......##", "##########"])).toEqual(["nook 5-7,4"]);
    expect(types(["..........", "..........", "..........", ".....#####", "P.......E#", "##########"])).toEqual(["needed 5-8,4"]);
  });

  it("'needed' is judged per nook: the one holding an egg is needed, the empty one beside it is not", () => {
    const rows = [".............", ".............", ".............", "#####...#####", "#....P.....E#", "#############"];
    expect(types(rows)).toEqual(["nook 1-4,4", "needed 8-11,4"]);
  });

  it("a locked door above a cell is open once its key is found, so it doesn't cramp the cell", () => {
    expect(types(["..........", "..........", "...L......", "P..L......", "##########"])).toEqual([]);
  });
});

describe("every level: nothing placed in it needs a stand cell with less than 2 clear rows", () => {
  for (const d of LEVELS) {
    for (const preview of [false, true]) {
      if (preview && !d.previewRows) continue;
      it(`${d.id} ${preview ? "previewRows" : "rows"}`, () => {
        const waters = d.water ? waterSurfaceRows(d.water).map((r) => Math.ceil(r)) : [undefined];
        const needed = headroomProblems(parseLevel(levelRows(d, preview)), undefined, waters).filter((p) => p.type === "needed");
        expect(needed).toEqual([]);
      });
    }
  }
});
