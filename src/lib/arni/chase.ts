import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import type { Level } from "./level/parseLevel.js";
import { TUNING } from "./tuning.js";

/**
 * A scrolling chase (Arni 2 preview only): something comes from the left
 * and Arni must keep ahead of it. World 3's avalanche in Avalanche Pass;
 * Sky's airship chase reuses it with its own look. The front only moves
 * forward. If it catches Arni he loses a heart and goes back to the last
 * checkpoint, and the chase starts over a little behind him.
 */
export interface ChaseDef {
  /** How fast the front comes (px/s). Slower than Arni runs: chaseProblems checks. */
  speed: number;
  /** A moment to get going, at the start and after every restart. */
  startDelayMs: number;
  /** How far behind Arni it starts (px). */
  startGapPx: number;
  /** It never falls further behind than this, so it's always on his heels. */
  maxGapPx: number;
  /** The column where it stops: the safe ground before the goal. */
  stopCol: number;
}

export const CHASE = {
  /** The camera keeps the front just inside the left edge of the screen. */
  cameraBehindPx: 120,
  /** A fair chase is at most this fraction of Arni's run speed. */
  maxSpeedFraction: 0.8,
} as const;

export interface ChaseState {
  /** Where the front is (px); it only moves right. */
  front: number;
  /** Time since (re)starting. */
  ms: number;
}

export function startChase(def: ChaseDef, arniX: number): ChaseState {
  return { front: arniX - def.startGapPx, ms: 0 };
}

/** After a respawn, it starts over behind wherever Arni comes back. */
export function restartChase(def: ChaseDef, arniX: number): ChaseState {
  return startChase(def, arniX);
}

export function stepChase(s: ChaseState, def: ChaseDef, dtMs: number, arniX: number): ChaseState {
  const ms = s.ms + dtMs;
  const stop = def.stopCol * TILE_SIZE;
  if (ms < def.startDelayMs) return { ...s, ms };
  let front = s.front + (def.speed * dtMs) / 1000;
  front = Math.max(front, arniX - def.maxGapPx);
  return { ms, front: Math.min(stop, Math.max(s.front, front)) };
}

/** Caught: Arni's back edge is behind the front. */
export function caughtByChase(s: ChaseState, arni: Rect): boolean {
  return arni.left < s.front;
}

/** The leftmost the camera may scroll (px): no looking back into the snow. */
export function chaseCameraLeft(front: number): number {
  return Math.max(0, front - CHASE.cameraBehindPx);
}

/** Why a chase level isn't fair (empty = fine). */
export function chaseProblems(level: Level, def: ChaseDef): string[] {
  const out: string[] = [];
  const startX = level.playerStart.tx;
  if (def.speed > TUNING.runSpeed * CHASE.maxSpeedFraction) out.push(`the chase is too fast (${def.speed} px/s)`);

  for (const s of level.spawns)
    if ((s.kind === "egg" || s.kind === "coin" || s.kind === "key") && s.tx < startX) out.push(`a ${s.kind} behind the start at ${s.tx},${s.ty}`);
  for (const at of Object.keys(level.amberContents)) {
    const tx = Number(at.split(",")[0]);
    if (tx < startX) out.push(`an amber behind the start at ${at}`);
  }

  // Keys must come before their doors: Arni can't run back for one.
  const keys = level.spawns.filter((s) => s.kind === "key").map((s) => s.tx).sort((a, b) => a - b);
  const doorCols: number[] = [];
  level.tiles.forEach((row) => row.forEach((k, tx) => k === "lockedDoor" && doorCols.indexOf(tx) < 0 && doorCols.push(tx)));
  doorCols.sort((a, b) => a - b);
  doorCols.forEach((x, i) => {
    if (keys.filter((k) => k < x).length < i + 1) out.push(`no key in front of the locked door at column ${x}`);
  });

  for (const n of level.spawns.filter((s) => s.kind === "nest"))
    if (def.stopCol >= n.tx - 1) out.push(`the chase must stop before the goal nest (column ${n.tx})`);
  return out;
}
