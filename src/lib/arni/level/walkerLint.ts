/**
 * A lint for walkers that don't turn at ledges (Arni 2 preview). Minions wake on
 * horizontal distance only, so a ledge-blind walker (the bunchling, and a frostling
 * sliding on ice, whose run is the ice itself plus a short skid: see enemyAi.ts, `patrol(speed, false)` and the "can't stop" slide)
 * placed on a floor that ends in a drop walks off before Arni gets there. That games
 * the budget ("All baddies") and can drop the walker onto Arni.
 *
 * The rule: the floor run under a walker (the standable tiles on its row, left and right
 * until a wall) must not end in
 *   - a fall of more than MAX_DROP rows (a short step down onto ground Arni meets anyway is fine),
 *   - a fall that lands on a hazard tile, or
 *   - no floor at all (a pit down to the bottom of the level).
 */
import { TILE_PROPS } from "./legend.js";
import type { Level, Spawn } from "./parseLevel.js";

/** A step down of this many rows or fewer onto ground is fine. */
export const MAX_DROP = 3;

export interface WalkerProblem {
  kind: string;
  tx: number;
  ty: number;
  /** Which end of its floor run is the trouble, and why. */
  detail: string;
}

/** Spawn kinds that don't turn at ledges at all. */
const LEDGE_BLIND: readonly string[] = ["bunchling"];

const standableAt = (level: Level, tx: number, ty: number) => {
  const k = level.tiles[ty]?.[tx];
  return !!k && TILE_PROPS[k].standable;
};
const solidAt = (level: Level, tx: number, ty: number) => {
  const k = level.tiles[ty]?.[tx];
  return !!k && TILE_PROPS[k].solid;
};

/** What a walker meets stepping off a floor end at column `tx` (the first column with no floor under row `ty`). */
function dropAt(level: Level, tx: number, ty: number): string | null {
  for (let y = ty + 1; y < level.height; y++) {
    const k = level.tiles[y][tx];
    if (k && TILE_PROPS[k].hazard) return `falls onto ${k} at ${tx},${y}`;
    if (k && TILE_PROPS[k].standable) return y - ty > MAX_DROP ? `drops ${y - ty} rows at ${tx}` : null;
  }
  return `falls into a pit at ${tx}`;
}

function isBlind(level: Level, s: Spawn): boolean {
  if (LEDGE_BLIND.includes(s.kind)) return true;
  if (s.kind === "frostling") return level.tiles[s.ty + 1]?.[s.tx] === "ice";
  return false;
}

/** A frostling slides its whole ice run (it can't stop) and skids a couple of tiles on past it; off the ice it turns at ledges. */
const SKID_TILES = 2;

export function walkerProblems(level: Level): WalkerProblem[] {
  const out: WalkerProblem[] = [];
  for (const s of level.spawns) {
    if (!isBlind(level, s)) continue;
    if (!standableAt(level, s.tx, s.ty + 1)) {
      out.push({ kind: s.kind, tx: s.tx, ty: s.ty, detail: "stands on nothing" });
      continue;
    }
    const slider = s.kind === "frostling";
    for (const dir of [-1, 1]) {
      let x = s.tx;
      let skid = 0;
      for (;;) {
        const nx = x + dir;
        if (nx < 0 || nx >= level.width || solidAt(level, nx, s.ty)) break; // a wall (or the level's edge) turns it
        if (slider && level.tiles[s.ty + 1][nx] !== "ice" && ++skid > SKID_TILES) break; // off the ice and walking: it turns at ledges
        if (!standableAt(level, nx, s.ty + 1)) {
          const d = dropAt(level, nx, s.ty);
          if (d) out.push({ kind: s.kind, tx: s.tx, ty: s.ty, detail: `${dir < 0 ? "left" : "right"} end ${d}` });
          break;
        }
        x = nx;
      }
    }
  }
  return out;
}
