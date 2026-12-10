import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { oneWayTraps } from "../../lib/arni/level/trapLint.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";

const traps = (rows: string[]) => oneWayTraps(parseLevel(rows));

describe("one-way trap lint", () => {
  it("flags a nook sealed by a one-way floor (jump in, can't drop out)", () => {
    const rows = ["#######", "#.....#", "#..o..#", "#=====#", "#.....#", "#P....#", "#######"];
    expect(traps(rows).length).toBeGreaterThan(0);
  });

  it("passes once the floor has a gap to drop through", () => {
    const rows = ["#######", "#.....#", "#..o..#", "#.====#", "#.....#", "#P....#", "#######"];
    expect(traps(rows)).toEqual([]);
  });

  it("passes a nook open to the side", () => {
    const rows = ["#########", "#.....#.#", "#..o....#", "#=====#.#", "#.....#.#", "#P......#", "#########"];
    expect(traps(rows)).toEqual([]);
  });

  it("catches the original Big Climb egg nook (sealed one-way floor)", () => {
    const original = LEVELS.find((l) => l.id === "w3-2")!.rows.map((r) => r.replace("##..====#", "##======#"));
    expect(original).not.toEqual([...LEVELS.find((l) => l.id === "w3-2")!.rows]);
    expect(traps(original).length).toBeGreaterThan(0);
  });

  it("no level has a one-way trap", () => {
    const bad: string[] = [];
    for (const d of LEVELS) {
      for (const [which, rows] of [["rows", d.rows], ["previewRows", d.previewRows]] as const) {
        if (!rows) continue;
        const t = traps([...rows]);
        if (t.length) bad.push(`${d.id} ${which}: ${t.length} cells, first at ${t[0]!.tx},${t[0]!.ty}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
