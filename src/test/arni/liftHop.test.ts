import { describe, it, expect } from "vitest";
import { plainJumpApexPx, hopChainProblems, hopChains, HOP_MARGIN_PX } from "../../lib/arni/level/liftHop.js";
import { levelById, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

// Vertical slabs have no phase: every lift in a level moves in lockstep, so the
// gap between two lifts never changes. A jump ignores the lift's own speed.
// So a chain of lifts can be climbed with plain jumps only if each gap is
// under a plain jump's apex (with room to land).
const level = (id: string) => parseLevel(levelRows(levelById(id)!, true));

describe("hopping up a chain of lockstep lifts", () => {
  it("a plain jump (860 px/s, 60 Hz steps) peaks about 185 px up, under 3 tiles", () => {
    const apex = plainJumpApexPx();
    expect(apex).toBeGreaterThan(175);
    expect(apex).toBeLessThan(195);
  });

  it("flags lifts 4 rows apart (256 px) and passes lifts 2 rows apart", () => {
    const rows = (ys: number[]) => {
      const grid = Array.from({ length: 30 }, () => ".".repeat(12).split(""));
      ys.forEach((y, i) => (grid[y][i % 2 ? 4 : 1] = "V"));
      grid[28][10] = "P";
      grid[29] = "#".repeat(12).split("");
      return parseLevel(grid.map((r) => r.join("")));
    };
    expect(hopChainProblems(rows([27, 23, 19]))).toHaveLength(2);
    expect(hopChainProblems(rows([27, 25, 23]))).toEqual([]);
  });

  it("Ram Halls' lift shaft can be climbed with plain jumps", () => {
    const lv = level("w3b-2");
    expect(hopChainProblems(lv)).toEqual([]);
    const chain = hopChains(lv).find((c) => c.length >= 4)!;
    expect(chain.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < chain.length; i++) expect((chain[i - 1].ty - chain[i].ty) * 64).toBeLessThanOrEqual(plainJumpApexPx() - HOP_MARGIN_PX);
    // the last lift rises to the landing's floor level (row 10), so stepping off is a walk
    const top = chain[chain.length - 1];
    expect(top.ty - 3).toBeLessThanOrEqual(10);
  });
});
