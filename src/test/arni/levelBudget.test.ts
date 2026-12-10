import { describe, it, expect } from "vitest";
import { LEVELS, levelRows, type LevelDef } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { DENSITY_BANDS, MAX_ARENA_MINIONS, MIN_MINIONS, isBossLevel, levelBudgetProblems, levelScreens, type BudgetCode } from "../../lib/arni/level/budget.js";

/**
 * Levels that don't meet the level budget yet, and why. Milestone 7.6 retunes
 * each one and takes it off this list; the test below fails if a listed level
 * starts passing (or fails for a different reason), so the list stays honest.
 * Codes: minions = minions per screen outside the world's band (a non-boss
 * level with 3 or fewer is always out; on a boss level, the run-up before the
 * gate), arena = more than 8 minions inside a boss arena, hazard = no hazard
 * tile (World 3 on), checkpoints = two closer than the minimum gap on both axes.
 */
const KNOWN: Record<string, { codes: readonly BudgetCode[]; why: string }> = {
  "w1-1": { codes: ["checkpoints", "minions"], why: "3 minions, wants at least 4 so \"3 left!\" fires; checkpoints at (65, 11) and (85, 11), under 35 apart on both axes" },
  "w2-5": { codes: ["checkpoints"], why: "checkpoints at (191, 11) and (200, 11), under 35 apart on both axes" },
  "w3-1": { codes: ["minions"], why: "4 minions in the level over 6.6 screens (0.61 a screen), band 1.5–2.5: wants 10–16" },
  "w3-2": { codes: ["checkpoints", "hazard", "minions"], why: "2 minions, wants at least 4 so \"3 left!\" fires; no hazard tile; checkpoints at (4, 20) and (11, 40), under 35 apart on both axes" },
  "w3-3": { codes: ["minions"], why: "3 minions, wants at least 4 so \"3 left!\" fires" },
  "w3-4": { codes: ["minions"], why: "3 minions, wants at least 4 so \"3 left!\" fires" },
  "w4-1": { codes: ["checkpoints", "hazard", "minions"], why: "7 minions in the level over 6.0 screens (1.17 a screen), band 1.5–2.5: wants 9–15; no hazard tile; checkpoints at (15, 7) and (43, 7), under 35 apart on both axes" },
  "w4-2": { codes: ["checkpoints", "minions"], why: "4 minions in the level over 4.1 screens (0.98 a screen), band 1.5–2.5: wants 7–10; checkpoints at (19, 19) and (5, 39), under 35 apart on both axes" },
  "w4-3": { codes: ["checkpoints", "hazard", "minions"], why: "8 minions in the level over 5.5 screens (1.45 a screen), band 1.5–2.5: wants 9–13; no hazard tile; checkpoints at (8, 3) and (42, 3), under 35 apart on both axes" },
  "w4-4": { codes: ["checkpoints", "hazard", "minions"], why: "7 minions in the level over 5.5 screens (1.27 a screen), band 1.5–2.5: wants 9–13; no hazard tile; checkpoints at (44, 10) and (78, 10), under 35 apart on both axes" },
  "w4-5": { codes: ["checkpoints", "hazard", "minions"], why: "2 minions before the arena over 2.5 screens (0.82 a screen), band 1.5–2.5: wants 4 or more; no hazard tile; checkpoints at (24, 11) and (46, 11), under 35 apart on both axes" },
  "w5-1": { codes: ["checkpoints", "hazard", "minions"], why: "11 minions in the level over 6.6 screens (1.67 a screen), band 2–3.5: wants 14–23; no hazard tile; checkpoints at (44, 4) and (68, 12), under 35 apart on both axes" },
  "w5-2": { codes: ["checkpoints", "hazard"], why: "no hazard tile; checkpoints at (17, 22) and (16, 39), under 35 apart on both axes" },
  "w5-3": { codes: ["checkpoints", "hazard", "minions"], why: "22 minions in the level over 4.3 screens (5.16 a screen), band 2–3.5: wants 9–14; no hazard tile; checkpoints at (8, 5) and (25, 15), under 35 apart on both axes" },
  "w5-4": { codes: ["hazard", "minions"], why: "19 minions in the level over 9.6 screens (1.98 a screen), band 2–3.5: wants 20–33; no hazard tile" },
  "w5-5": { codes: ["checkpoints", "hazard"], why: "no hazard tile; checkpoints at (41, 11) and (74, 11), under 35 apart on both axes" },
  "w3b-1": { codes: ["checkpoints", "minions"], why: "8 minions in the level over 6.6 screens (1.21 a screen), band 1.5–3: wants 10–19; checkpoints at (115, 7) and (99, 10), under 35 apart on both axes" },
  "w3b-2": { codes: ["checkpoints"], why: "checkpoints at (77, 9) and (60, 27), under 35 apart on both axes" },
  "w3b-3": { codes: ["checkpoints", "minions"], why: "7 minions in the level over 5.3 screens (1.31 a screen), band 1.5–3: wants 8–16; checkpoints at (51, 29) and (18, 30), under 35 apart on both axes" },
  "w3b-4": { codes: ["checkpoints"], why: "checkpoints at (36, 13) and (63, 13), under 35 apart on both axes" },
};

function problemsOf(d: LevelDef) {
  return levelBudgetProblems(d, parseLevel(levelRows(d, true)));
}

describe("the level budget (what a level in play must hold)", () => {
  it("has a density band for every world that rises after World 1, and arena and floor limits", () => {
    expect(DENSITY_BANDS["1"]).toEqual([0.7, 1.4]);
    expect(DENSITY_BANDS["2"]).toEqual([1.5, 3.5]);
    expect(DENSITY_BANDS["3"]).toEqual([1.5, 2.5]);
    expect(DENSITY_BANDS["4"]).toEqual([1.5, 2.5]);
    expect(DENSITY_BANDS["5"]).toEqual([2.0, 3.5]);
    expect(DENSITY_BANDS["3b"]).toEqual([1.5, 3.0]);
    expect(MIN_MINIONS).toBe(4);
    expect(MAX_ARENA_MINIONS).toBe(8);
  });

  it("measures a level in screens along its long axis (20 columns wide, 11.25 rows tall)", () => {
    expect(levelScreens(parseLevel(["P" + ".".repeat(99), "#".repeat(100)]))).toBe(5);
    const tall: string[] = [];
    for (let y = 0; y < 45; y++) tall.push(y === 44 ? "P#########" : "..........");
    expect(levelScreens(parseLevel(tall))).toBe(4);
    // a square-ish level counts along whichever side is more screens long: 60 rows (5.3 screens) beats 64 columns (3.2)
    const squarish: string[] = [];
    for (let y = 0; y < 60; y++) squarish.push(y === 59 ? "P" + "#".repeat(63) : ".".repeat(64));
    expect(levelScreens(parseLevel(squarish))).toBeCloseTo(60 / 11.25, 5);
  });

  it("a boss level is the last level of a world that ends at a boss", () => {
    const bosses = LEVELS.filter(isBossLevel).map((l) => l.id);
    expect(bosses).toEqual(["w1-5", "w2-5", "w3-5", "w4-5", "w5-5", "w3b-4"]);
  });

  // World 1 wants 0.7–1.4 minions a screen: a 100-column level is 5 screens, so 4–7 minions
  const strip = (minions: number, extra: (row: string[]) => void = () => {}) => {
    const row = Array.from({ length: 100 }, () => ".");
    row[0] = "P";
    for (let i = 0; i < minions; i++) row[2 + i * 2] = "g";
    row[99] = "N";
    extra(row);
    return parseLevel([row.join(""), "#".repeat(100)]);
  };
  const byId = (id: string) => LEVELS.filter((l) => l.id === id)[0];

  it("flags a level whose minions per screen fall outside its world's band", () => {
    const w1 = byId("w1-1");
    expect(levelBudgetProblems(w1, strip(5))).toEqual([]);
    expect(levelBudgetProblems(w1, strip(7))).toEqual([]);
    expect(levelBudgetProblems(w1, strip(3)).map((p) => p.code)).toEqual(["minions"]);
    expect(levelBudgetProblems(w1, strip(8)).map((p) => p.code)).toEqual(["minions"]);
  });

  it("a non-boss level always holds more than 3 minions, however short it is (so '3 left!' fires)", () => {
    const w1 = byId("w1-1");
    const short = parseLevel(["P.gg.gN", "#######"]); // 3 minions on a third of a screen
    expect(levelBudgetProblems(w1, short).map((p) => p.code)).toEqual(["minions"]);
    expect(levelBudgetProblems(w1, short)[0].detail).toContain("at least 4");
  });

  it("flags a missing hazard from World 3 on", () => {
    const flat = parseLevel(["P.gN", "####"]);
    expect(levelBudgetProblems(byId("w3-1"), flat).map((p) => p.code).sort()).toEqual(["hazard", "minions"]);
  });

  it("flags checkpoints closer than the minimum gap", () => {
    const w1 = byId("w1-1");
    const cps = (gap: number) => strip(5, (row) => { row[20] = "C"; row[20 + gap] = "C"; });
    expect(levelBudgetProblems(w1, cps(40))).toEqual([]);
    expect(levelBudgetProblems(w1, cps(20)).map((p) => p.code)).toEqual(["checkpoints"]);
  });

  it("a boss level: the arena holds at most 8 minions, and a run-up of 2 screens or more holds at least its world's floor (and may run busier)", () => {
    const boss = byId("w1-5");
    // run-up: columns 0-59 (3 screens; World 1's floor 0.7 wants 3 or more); gate at 60, Rex at 75
    const arena = (runUp: number, guards: number) => {
      const row = Array.from({ length: 80 }, () => ".");
      row[0] = "P";
      for (let i = 0; i < runUp; i++) row[2 + i * 2] = "g";
      row[60] = "|";
      for (let i = 0; i < guards; i++) row[62 + i] = "g";
      row[75] = "K";
      row[79] = "#";
      return parseLevel([row.join(""), "#".repeat(80)]);
    };
    expect(levelBudgetProblems(boss, arena(3, 2))).toEqual([]);
    expect(levelBudgetProblems(boss, arena(3, 9)).map((p) => p.code)).toEqual(["arena"]);
    expect(levelBudgetProblems(boss, arena(2, 2)).map((p) => p.code)).toEqual(["minions"]);
    expect(levelBudgetProblems(boss, arena(2, 2))[0].detail).toContain("wants 3 or more");
    expect(levelBudgetProblems(boss, arena(25, 2))).toEqual([]);
    // a run-up of exactly 2 screens (gate at column 40) holds the floor; just under it doesn't need to
    const atEdge = (gate: number) => {
      const row = Array.from({ length: gate + 20 }, () => ".");
      row[0] = "P";
      row[gate] = "|";
      row[gate + 15] = "K";
      row[gate + 19] = "#";
      return parseLevel([row.join(""), "#".repeat(gate + 20)]);
    };
    expect(levelBudgetProblems(boss, atEdge(40)).map((p) => p.code)).toEqual(["minions"]);
    expect(levelBudgetProblems(boss, atEdge(39))).toEqual([]);
    // a boss level must have an arena
    expect(levelBudgetProblems(boss, parseLevel(["P.....", "######"])).map((p) => p.code)).toEqual(["arena"]);
    // an arena-only boss level (run-up under 2 screens) has no minion floor
    const short = parseLevel(["P..........|..K..#", "##################"]);
    expect(levelBudgetProblems(boss, short)).toEqual([]);
  });

  it("two checkpoints are far enough apart when they are 35 tiles apart on either axis (decided 2026-12-10)", () => {
    const d = LEVELS.filter((l) => l.id === "w1-1")[0];
    const grid = (cps: readonly [number, number][]) => {
      const rows: string[][] = [];
      for (let y = 0; y < 60; y++) rows.push(Array.from({ length: 60 }, () => (y === 59 ? "#" : ".")));
      rows[59][0] = "P";
      for (let i = 0; i < 6; i++) rows[58][2 + i * 2] = "g";
      for (const [x, y] of cps) rows[y][x] = "C";
      return parseLevel(rows.map((r) => r.join("")));
    };
    const codes = (cps: readonly [number, number][]) => levelBudgetProblems(d, grid(cps)).map((p) => p.code);
    // 20 across and 20 up: too close on both axes
    expect(codes([[5, 40], [25, 20]])).toContain("checkpoints");
    // 5 across but 36 up: far enough
    expect(codes([[5, 50], [10, 14]])).not.toContain("checkpoints");
    // 40 across, same row: far enough
    expect(codes([[5, 30], [45, 30]])).not.toContain("checkpoints");
    // every pair counts, not just neighbours in one order: a third checkpoint close to the first fails
    expect(codes([[5, 50], [10, 14], [12, 45]])).toContain("checkpoints");
    expect(levelBudgetProblems(d, grid([[5, 40], [25, 20]]))[0].detail).toContain("(25, 20) and (5, 40)");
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
