import { describe, it, expect } from "vitest";
import { levelById, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { levelBudgetProblems, levelScreens, DENSITY_BANDS, MIN_CHECKPOINT_GAP, MAX_ARENA_MINIONS } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { findArena } from "../../lib/arni/arena.js";
import { isEnemyKind } from "../../lib/arni/combat.js";

// Milestone 7.6, C5: every Goat Keep level holds the density budget. The Keep's
// own design (a checkpoint right before each bottomless pit) is kept wherever
// the 35-column spacing allows; K3 is the one place it can't (see below).
const IDS = ["w3b-1", "w3b-2", "w3b-3", "w3b-4"] as const;
const load = (id: string) => {
  const def = levelById(id)!;
  return { def, level: parseLevel(levelRows(def, true)) };
};

describe("Goat Keep and the level budget (C5)", () => {
  for (const id of IDS) {
    it(`${id} has no budget problems`, () => {
      const { def, level } = load(id);
      expect(levelBudgetProblems(def, level)).toEqual([]);
    });
  }

  it("the Keep band is 1.5 to 3 minions a screen", () => {
    expect(DENSITY_BANDS["3b"]).toEqual([1.5, 3.0]);
  });

  for (const id of ["w3b-1", "w3b-2", "w3b-3"] as const) {
    it(`${id} holds at least 4 minions, inside the Keep band for its length`, () => {
      const { level } = load(id);
      const n = placedMinions(level);
      const screens = levelScreens(level);
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeGreaterThanOrEqual(1.5 * screens);
      expect(n).toBeLessThanOrEqual(3 * screens);
    });
  }

  it("the Goat King's arena places at most 8 minions (the King calls in the rest)", () => {
    const { level } = load("w3b-4");
    const arena = findArena(level)!;
    let inside = 0;
    for (const s of level.spawns) if (isEnemyKind(s.kind) && s.tx >= arena.leftTx && s.tx <= arena.rightTx) inside++;
    expect(inside).toBeLessThanOrEqual(MAX_ARENA_MINIONS);
  });

  it("fainting goats are not minions: K2's seven add nothing to its count", () => {
    const { level } = load("w3b-2");
    const fainters = level.spawns.filter((s) => s.kind === "fainter").length;
    const others = level.spawns.filter((s) => isEnemyKind(s.kind) && s.kind !== "fainter").length;
    expect(fainters).toBe(7);
    expect(placedMinions(level)).toBe(others);
  });

  it("every pair of checkpoints is 35 or more apart on columns or rows, and each level keeps at least two", () => {
    for (const id of IDS) {
      const cps = load(id).level.spawns.filter((s) => s.kind === "checkpoint");
      expect(cps.length, id).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < cps.length; i++)
        for (let j = i + 1; j < cps.length; j++) {
          const far = Math.abs(cps[i].tx - cps[j].tx) >= MIN_CHECKPOINT_GAP || Math.abs(cps[i].ty - cps[j].ty) >= MIN_CHECKPOINT_GAP;
          expect(far, `${id} (${cps[i].tx}, ${cps[i].ty}) and (${cps[j].tx}, ${cps[j].ty})`).toBe(true);
        }
    }
  });

  it("the final lists: K1 51 and 99 (before the bridge pit); K2 37 (past the first ram), 77 and 138; K3 16 and 51; K4 28 and 63", () => {
    const list = (id: string) => load(id).level.spawns.filter((s) => s.kind === "checkpoint").map((s) => `${s.tx},${s.ty}`).sort();
    expect(list("w3b-1")).toEqual(["51,33", "99,10"]);
    expect(list("w3b-2")).toEqual(["138,9", "37,27", "77,9"]);
    expect(list("w3b-3")).toEqual(["16,30", "51,29"]);
    expect(list("w3b-4")).toEqual(["28,13", "63,13"]);
  });

  it("K2's first checkpoint is past the first ram (34, 27), not in front of him", () => {
    const { level } = load("w3b-2");
    const ram = level.spawns.filter((s) => s.kind === "billyRam").sort((a, b) => a.tx - b.tx)[0];
    const first = level.spawns.filter((s) => s.kind === "checkpoint").sort((a, b) => a.tx - b.tx)[0];
    expect(first.tx).toBeGreaterThan(ram.tx);
  });
});
