import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { walkerProblems } from "../../lib/arni/level/walkerLint.js";

/** Live `rows` with a ledge-blind walker over a drop: not changed here (live game), listed with why. */
const WHY = "live map: a bunchling on a floor run that ends in a pit, hazard or long drop (the live game must not change; the preview map is fixed)";
const KNOWN_LIVE: Record<string, string> = Object.fromEntries(["w1-2", "w1-3", "w1-4", "w1-5", "w2-1", "w2-2", "w2-3", "w2-4", "w2-5"].map((id) => [id, WHY]));

describe("the ledge-blind walker lint", () => {
  const mk = (rows: string[]) => parseLevel(rows);

  it("flags a bunchling at the end of a ledge over a long drop", () => {
    const drop = mk(["P.........", "..........", "..g.......", "#####.....", "..........", "..........", "..........", "##########"]);
    expect(walkerProblems(drop).map((p) => p.detail).join()).toContain("drops 5 rows");
  });

  it("passes a short step down and a floor with walls at both ends", () => {
    const step = mk(["P.........", "..g.......", "#####.....", "##########"]);
    expect(walkerProblems(step)).toEqual([]);
    const walled = mk(["P.........", "#.g.#.....", "#####....."]);
    expect(walkerProblems(walled)).toEqual([]);
  });

  it("flags a pit and a fall onto a hazard", () => {
    const pit = mk(["P.........", "..g.......", "#####....."]);
    expect(walkerProblems(pit).map((p) => p.detail).join()).toContain("pit");
    const lava = mk(["P.........", "..g.......", "#####.....", "..........", "..........", "..........", "##########"].map((r, i) => (i === 6 ? "#####~~~~~" : r)));
    expect(walkerProblems(lava).map((p) => p.detail).join()).toContain("lava");
  });

  it("ignores ledge-turning kinds (a peelback)", () => {
    const peel = mk(["P.........", "..y.......", "#####....."]);
    expect(walkerProblems(peel)).toEqual([]);
  });

  it("a frostling slides its ice run and skids two tiles on: doomed if that ends at a drop, safe once it walks again", () => {
    const air = ["............", "............", "............", "............"];
    const safe = mk(["P...........", "...F........", "IIIIII######", "############"]);
    expect(walkerProblems(safe)).toEqual([]);
    const doomed = mk(["P...........", "...F........", "IIIIIIIIIII.", ...air, "############"]);
    expect(walkerProblems(doomed).map((p) => p.detail).join()).toContain("drops 6 rows");
    const walksAgain = mk(["P...........", "...F........", "IIIIII###...", ...air, "############"]);
    expect(walkerProblems(walksAgain)).toEqual([]); // the ground after the ice is long enough to skid out and turn
    const ice2pit = mk(["P...........", "...F........", "IIIIII#.....", ...air, "############"]);
    expect(walkerProblems(ice2pit).map((p) => p.kind)).toContain("frostling");
  });

  it("every level's live rows and previewRows pass (live ones on the KNOWN list excepted)", () => {
    const bad: string[] = [];
    for (const d of LEVELS) {
      for (const [which, rows] of [["rows", d.rows], ["previewRows", d.previewRows]] as const) {
        if (!rows) continue;
        const ps = walkerProblems(parseLevel(rows));
        if (which === "rows" && KNOWN_LIVE[d.id]) continue;
        if (which === "rows" && d.previewRows && !KNOWN_LIVE[d.id]) continue; // shadowed: the preview plays previewRows (w5-4's old rows are pinned by hash)
        for (const p of ps) bad.push(`${d.id} ${which}: ${p.kind} at ${p.tx},${p.ty}: ${p.detail}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("only the live game's own ten levels are on the KNOWN list; Worlds 3-5 maps are preview content and must pass", () => {
    const live = LEVELS.slice(0, LIVE_LEVEL_COUNT).map((l) => l.id);
    for (const id of Object.keys(KNOWN_LIVE)) expect(live).toContain(id);
  });

  it("the KNOWN live list is honest: each entry still has a problem", () => {
    for (const id of Object.keys(KNOWN_LIVE)) {
      const d = LEVELS.find((l) => l.id === id)!;
      expect(walkerProblems(parseLevel(d.rows)).length, id).toBeGreaterThan(0);
    }
  });
});
