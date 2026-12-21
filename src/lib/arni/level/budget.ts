/**
 * The level budget (Arni 2, Milestones 7.5 and 7.6): what every level in play
 * must hold, so the later worlds can't go flat again. Pure checks over a parsed
 * level; src/test/arni/levelBudget.test.ts runs them over every level, with an
 * explicit list of the levels that don't meet it yet.
 *
 * - Minions (see `placedMinions`, the same count the All baddies trophy and the
 *   "10 left!"/"3 left!" cues use) per screen of level length: a band per
 *   world that rises after World 1, so a longer level holds more. Where they go
 *   is up to the level; there is no per-screen rule. A non-boss level always
 *   holds at least `MIN_MINIONS`, so the "3 left!" cue always fires.
 * - A boss level (see `isBossLevel`) is split at its arena gate: at most
 *   `MAX_ARENA_MINIONS` placed inside the arena, and a run-up of at least
 *   `MIN_RUN_UP_SCREENS` holds at least its world's band floor and may run
 *   busier, as a world's finale stretch (w1-5 and Rex's Throne are whole
 *   levels with Rex at the end). A shorter run-up has no minion floor.
 * - A hazard tile (thorns, lava) in every level from World 3 on.
 * - Every two checkpoints at least `MIN_CHECKPOINT_GAP` tiles apart on either axis (columns or rows; decided 2026-12-10).
 */
import { foeWeight, placedMinions } from "../accolades.js";
import { findArena } from "../arena.js";
import { isEnemyKind } from "../combat.js";
import { TILE_SIZE, VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";
import type { LevelDef, WorldId } from "./levels/index.js";

/** Inclusive minions-per-screen band per world (decided 2026-12-10). */
export const DENSITY_BANDS: Record<WorldId, readonly [number, number]> = {
  "1": [0.7, 1.4],
  "2": [1.5, 3.5],
  "3": [1.5, 2.5],
  "4": [1.5, 2.5],
  "5": [2.0, 3.5],
  "3b": [1.5, 3.0],
  // Starry Encore: World 4-B, a step past World 3 (the placeholders borrow World 3 maps).
  "4b": [1.5, 2.5],
};

/** Fewest minions in a non-boss level: more than 3, so "3 left!" fires. */
export const MIN_MINIONS = 4;
/** Most minions placed inside a boss arena (the boss summons more). */
export const MAX_ARENA_MINIONS = 8;
/** A boss level's run-up this long or longer must meet its world's band. */
export const MIN_RUN_UP_SCREENS = 2;

const SCREEN_TILES_W = VIEW_WIDTH / TILE_SIZE;
const SCREEN_TILES_H = VIEW_HEIGHT / TILE_SIZE;

/** A level's length in screens along its long axis, measured in screens: the larger of columns / 20 and rows / 11.25. */
export function levelScreens(level: Level): number {
  return Math.max(level.height / SCREEN_TILES_H, level.width / SCREEN_TILES_W);
}

/** Two checkpoints closer than this many tiles on both axes are too close. */
export const MIN_CHECKPOINT_GAP = 35;

/** Worlds whose levels must hold a hazard tile (3 on; the Keep is a World 3 bonus). */
const HAZARD_WORLDS: readonly WorldId[] = ["3", "4", "5", "3b"];

export type BudgetCode = "minions" | "arena" | "hazard" | "checkpoints";

export interface BudgetProblem {
  code: BudgetCode;
  detail: string;
}

/** A world's boss level: it ends at a boss and is the last in its world (w1-5 … w5-5, the Goat King's throne). The earlier levels with a Rex waiting at the end are ordinary levels. */
export function isBossLevel(def: LevelDef): boolean {
  return def.goal === "boss" && def.id.endsWith(def.world === "3b" ? "-4" : "-5");
}

function inBand(n: number, screens: number, band: readonly [number, number]): boolean {
  // a small slack so a level right on a band edge isn't missed by float noise
  return n >= band[0] * screens - 1e-9 && n <= band[1] * screens + 1e-9;
}

function bandDetail(n: number, screens: number, band: readonly [number, number], what: string): string {
  const lo = Math.ceil(band[0] * screens - 1e-9);
  const hi = Math.floor(band[1] * screens + 1e-9);
  return `${n} minions ${what} over ${screens.toFixed(1)} screens (${(n / screens).toFixed(2)} a screen), band ${band[0]}–${band[1]}: wants ${lo}–${hi}`;
}

function minionProblems(def: LevelDef, level: Level): BudgetProblem[] {
  const band = DENSITY_BANDS[def.world];
  const boss = isBossLevel(def);
  const arena = boss ? findArena(level) : null;
  if (boss && !arena) return [{ code: "arena", detail: "a boss level with no arena (no Rex 'K' with a gate '|')" }];
  if (!arena) {
    const n = placedMinions(level);
    const screens = levelScreens(level);
    if (n < MIN_MINIONS) return [{ code: "minions", detail: `${n} minions, wants at least ${MIN_MINIONS} so "3 left!" fires` }];
    if (!inBand(n, screens, band)) return [{ code: "minions", detail: bandDetail(n, screens, band, "in the level") }];
    return [];
  }
  const out: BudgetProblem[] = [];
  let inside = 0;
  let runUp = 0;
  for (const s of level.spawns) {
    if (!isEnemyKind(s.kind)) continue;
    if (s.tx >= arena.leftTx && s.tx <= arena.rightTx) inside += foeWeight(s.kind);
    else if (s.tx < arena.gateTx) runUp += foeWeight(s.kind);
  }
  const runUpScreens = arena.gateTx / SCREEN_TILES_W;
  // a run-up is the world's finale stretch: it holds at least the band's floor and may run busier
  const busy: readonly [number, number] = [band[0], Infinity];
  if (runUpScreens >= MIN_RUN_UP_SCREENS && !inBand(runUp, runUpScreens, busy)) out.push({ code: "minions", detail: bandDetail(runUp, runUpScreens, band, "before the arena").replace(/–\d+$/, " or more") });
  if (inside > MAX_ARENA_MINIONS) out.push({ code: "arena", detail: `${inside} minions in the arena, at most ${MAX_ARENA_MINIONS}` });
  return out;
}

export function levelBudgetProblems(def: LevelDef, level: Level): BudgetProblem[] {
  const out: BudgetProblem[] = minionProblems(def, level);

  if (HAZARD_WORLDS.indexOf(def.world) >= 0) {
    let hazards = 0;
    for (const row of level.tiles) for (const k of row) if (k !== null && TILE_PROPS[k].hazard) hazards++;
    if (hazards === 0) out.push({ code: "hazard", detail: "no hazard tile" });
  }

  const spots = level.spawns.filter((s) => s.kind === "checkpoint");
  outer: for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const a = spots[i];
      const b = spots[j];
      if (Math.abs(a.tx - b.tx) < MIN_CHECKPOINT_GAP && Math.abs(a.ty - b.ty) < MIN_CHECKPOINT_GAP) {
        out.push({ code: "checkpoints", detail: `checkpoints at (${a.tx}, ${a.ty}) and (${b.tx}, ${b.ty}), under ${MIN_CHECKPOINT_GAP} apart on both axes` });
        break outer;
      }
    }
  }
  return out;
}
