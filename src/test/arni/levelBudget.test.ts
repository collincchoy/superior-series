import { describe, it, expect } from "vitest";
import { LEVELS, levelRows, type LevelDef } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { BUDGET_RANGES, isBossLevel, levelBudgetProblems, minionRange, type BudgetCode } from "../../lib/arni/level/budget.js";

/**
 * Levels that don't meet the level budget yet, and why. Milestone 7.6 retunes
 * each one and takes it off this list; the test below fails if a listed level
 * starts passing (or fails for a different reason), so the list stays honest.
 * Codes: minions = placed minions outside the world's range (a non-boss level
 * with 3 or fewer is always outside it), hazard = no hazard tile (World 3 on),
 * checkpoints = two closer than the minimum gap.
 */
const KNOWN: Record<string, { codes: readonly BudgetCode[]; why: string }> = {
  "w1-1": { codes: ["minions", "checkpoints"], why: "3 minions, budget 5–10; checkpoints at 65 and 85 (columns), under 35 apart" },
  "w1-5": { codes: ["minions"], why: "16 minions, budget 3–8" },
  "w2-1": { codes: ["minions"], why: "11 minions, budget 12–25" },
  "w2-4": { codes: ["minions"], why: "34 minions, budget 12–25" },
  "w2-5": { codes: ["minions", "checkpoints"], why: "35 minions, budget 3–8; checkpoints at 191 and 200 (columns), under 35 apart" },
  "w3-1": { codes: ["minions"], why: "4 minions, budget 8–14" },
  "w3-2": { codes: ["minions", "hazard", "checkpoints"], why: "2 minions, budget 8–14; no hazard tile; checkpoints at 20 and 40 (rows), under 35 apart" },
  "w3-3": { codes: ["minions"], why: "3 minions, budget 8–14" },
  "w3-4": { codes: ["minions"], why: "3 minions, budget 8–14" },
  "w4-1": { codes: ["minions", "hazard", "checkpoints"], why: "7 minions, budget 8–12; no hazard tile; checkpoints at 15 and 43 (columns), under 35 apart" },
  "w4-2": { codes: ["minions", "checkpoints"], why: "4 minions, budget 8–12; checkpoints at 19 and 39 (rows), under 35 apart" },
  "w4-3": { codes: ["hazard", "checkpoints"], why: "no hazard tile; checkpoints at 8 and 42 (columns), under 35 apart" },
  "w4-4": { codes: ["minions", "hazard", "checkpoints"], why: "7 minions, budget 8–12; no hazard tile; checkpoints at 44 and 78 (columns), under 35 apart" },
  "w4-5": { codes: ["minions", "hazard", "checkpoints"], why: "2 minions, budget 3–8; no hazard tile; checkpoints at 24 and 46 (columns), under 35 apart" },
  "w5-1": { codes: ["minions", "hazard", "checkpoints"], why: "11 minions, budget 12–22; no hazard tile; checkpoints at 44 and 68 (columns), under 35 apart" },
  "w5-2": { codes: ["hazard", "checkpoints"], why: "no hazard tile; checkpoints at 22 and 39 (rows), under 35 apart" },
  "w5-3": { codes: ["hazard", "checkpoints"], why: "no hazard tile; checkpoints at 5 and 15 (rows), under 35 apart" },
  "w5-4": { codes: ["hazard"], why: "no hazard tile" },
  "w5-5": { codes: ["minions", "hazard", "checkpoints"], why: "9 minions, budget 3–8; no hazard tile; checkpoints at 41 and 74 (columns), under 35 apart" },
  "w3b-1": { codes: ["minions", "checkpoints"], why: "8 minions, budget 10–16; checkpoints at 91 and 99 (columns), under 35 apart" },
  "w3b-2": { codes: ["minions", "checkpoints"], why: "17 minions, budget 10–16; checkpoints at 37 and 60 (columns), under 35 apart" },
  "w3b-3": { codes: ["minions", "checkpoints"], why: "7 minions, budget 10–16; checkpoints at 18 and 20 (columns), under 35 apart" },
  "w3b-4": { codes: ["checkpoints"], why: "checkpoints at 36 and 63 (columns), under 35 apart" },
};

function problemsOf(d: LevelDef) {
  return levelBudgetProblems(d, parseLevel(levelRows(d, true)));
}

describe("the level budget (what a level in play must hold)", () => {
  it("has ranges for every world, and every non-boss minimum is above 3 (so the '3 left!' cue fires)", () => {
    expect(BUDGET_RANGES["1"]).toEqual([5, 10]);
    expect(BUDGET_RANGES["2"]).toEqual([12, 25]);
    expect(BUDGET_RANGES["3"]).toEqual([8, 14]);
    expect(BUDGET_RANGES["4"]).toEqual([8, 12]);
    expect(BUDGET_RANGES["5"]).toEqual([12, 22]);
    expect(BUDGET_RANGES["3b"]).toEqual([10, 16]);
    expect(BUDGET_RANGES.boss).toEqual([3, 8]);
    for (const k of ["1", "2", "3", "4", "5", "3b"] as const) expect(BUDGET_RANGES[k][0]).toBeGreaterThan(3);
  });

  it("a boss level is the last level of a world that ends at a boss", () => {
    const bosses = LEVELS.filter(isBossLevel).map((l) => l.id);
    expect(bosses).toEqual(["w1-5", "w2-5", "w3-5", "w4-5", "w5-5", "w3b-4"]);
    expect(minionRange(LEVELS.filter((l) => l.id === "w3-5")[0])).toEqual([3, 8]);
    expect(minionRange(LEVELS.filter((l) => l.id === "w3-4")[0])).toEqual([8, 14]);
  });

  it("flags a level with too few or too many minions, no hazard in World 3 on, and close checkpoints", () => {
    const d = LEVELS.filter((l) => l.id === "w3-1")[0];
    const flat = parseLevel(["P.gN", "####"]);
    expect(levelBudgetProblems(d, flat).map((p) => p.code).sort()).toEqual(["hazard", "minions"]);
    // World 1 wants 5-10 minions: five here, and two checkpoints `gap` columns apart
    const level = (gap: number) => {
      const row = Array.from({ length: 100 }, () => ".");
      "Pgggggg".split("").forEach((ch, i) => (row[i] = ch));
      row[10] = "C";
      row[10 + gap] = "C";
      row[99] = "N";
      return parseLevel([row.join(""), "#".repeat(100)]);
    };
    const w1 = LEVELS.filter((l) => l.id === "w1-1")[0];
    expect(levelBudgetProblems(w1, level(40))).toEqual([]);
    expect(levelBudgetProblems(w1, level(20)).map((p) => p.code)).toEqual(["checkpoints"]);
  });

  it("a tall level measures checkpoint spacing in rows", () => {
    const d = LEVELS.filter((l) => l.id === "w1-1")[0];
    const rows: string[] = [];
    for (let y = 0; y < 60; y++) rows.push(y === 20 || y === 40 ? "C.g.g.g.g.g.g." : y === 59 ? "P#############" : "..............");
    // 20 rows apart on a 60-row, 14-column level: too close
    expect(levelBudgetProblems(d, parseLevel(rows)).map((p) => p.code)).toContain("checkpoints");
    rows[40] = "..............";
    rows[55] = "C.............";
    expect(levelBudgetProblems(d, parseLevel(rows)).map((p) => p.code)).not.toContain("checkpoints");
  });

  it("every level in play meets the budget, or is on the known list for exactly the reasons given", () => {
    for (const d of LEVELS) {
      const codes = problemsOf(d).map((p) => p.code).sort();
      const known = KNOWN[d.id];
      if (!known) expect(codes, `${d.id} is over budget: add it to KNOWN with a reason, or fix it`).toEqual([]);
      else expect(codes, `${d.id} changed: update or remove its KNOWN entry`).toEqual([...known.codes].sort());
    }
  });

  it("the known list names only real levels", () => {
    for (const id of Object.keys(KNOWN)) expect(LEVELS.some((l) => l.id === id), id).toBe(true);
  });
});
