/**
 * The level budget (Arni 2, Milestone 7.5): what every level in play must
 * hold, so the later worlds can't go flat again. Pure checks over a parsed
 * level; src/test/arni/levelBudget.test.ts runs them over every level, with an
 * explicit list of the levels that don't meet it yet.
 *
 * - Minions placed (see `placedMinions`): a range per world, a smaller one for
 *   a world's boss level. A non-boss range always starts above 3, so the
 *   "3 left!" cue (enemies-left flashes at 10 and 3) always fires.
 * - A hazard tile (thorns, lava) in every level from World 3 on.
 * - Checkpoints at least `MIN_CHECKPOINT_GAP` apart (columns; rows in a tall level, one taller than it is wide).
 */
import { placedMinions } from "../accolades.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";
import type { LevelDef, WorldId } from "./levels/index.js";

/** Inclusive minion range per world, and for boss levels. */
export const BUDGET_RANGES: Record<WorldId | "boss", readonly [number, number]> = {
  "1": [5, 10],
  "2": [12, 25],
  "3": [8, 14],
  "4": [8, 12],
  "5": [12, 22],
  "3b": [10, 16],
  boss: [3, 8],
};

/** Checkpoints closer than this many columns (rows in a tall level) are too many. */
export const MIN_CHECKPOINT_GAP = 35;

/** Worlds whose levels must hold a hazard tile (3 on; the Keep is a World 3 bonus). */
const HAZARD_WORLDS: readonly WorldId[] = ["3", "4", "5", "3b"];

export type BudgetCode = "minions" | "hazard" | "checkpoints";

export interface BudgetProblem {
  code: BudgetCode;
  detail: string;
}

/** A world's boss level: it ends at a boss and is the last in its world (w1-5 … w5-5, the Goat King's throne). The earlier levels with a Rex waiting at the end are ordinary levels. */
export function isBossLevel(def: LevelDef): boolean {
  return def.goal === "boss" && def.id.endsWith(def.world === "3b" ? "-4" : "-5");
}

export function minionRange(def: LevelDef): readonly [number, number] {
  return isBossLevel(def) ? BUDGET_RANGES.boss : BUDGET_RANGES[def.world];
}

export function levelBudgetProblems(def: LevelDef, level: Level): BudgetProblem[] {
  const out: BudgetProblem[] = [];
  const [min, max] = minionRange(def);
  const minions = placedMinions(level);
  if (minions < min || minions > max) out.push({ code: "minions", detail: `${minions} minions, budget ${min}–${max}` });

  if (HAZARD_WORLDS.indexOf(def.world) >= 0) {
    let hazards = 0;
    for (const row of level.tiles) for (const k of row) if (k !== null && TILE_PROPS[k].hazard) hazards++;
    if (hazards === 0) out.push({ code: "hazard", detail: "no hazard tile" });
  }

  const tall = level.height > level.width;
  const spots = level.spawns
    .filter((s) => s.kind === "checkpoint")
    .map((s) => (tall ? s.ty : s.tx))
    .sort((a, b) => a - b);
  for (let i = 1; i < spots.length; i++) {
    if (spots[i] - spots[i - 1] < MIN_CHECKPOINT_GAP) {
      out.push({ code: "checkpoints", detail: `checkpoints at ${spots[i - 1]} and ${spots[i]} (${tall ? "rows" : "columns"}), under ${MIN_CHECKPOINT_GAP} apart` });
      break;
    }
  }
  return out;
}
