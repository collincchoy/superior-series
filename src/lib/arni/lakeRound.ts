import { pushOf, tuningOf, type TuningInput } from "./bossTuning.js";
import type { TileKind } from "./level/legend.js";

/**
 * Banana Split's lake by round (Arni 2 preview only). Round 1 is the lake as
 * it was: nothing changes. From round 2 the lake thins (a few more tiles of
 * thin ice open in the middle) and each crash into a wall shakes icicles
 * loose over the tiles by that wall. Pure; the scene (BananaLake.ts) draws it.
 */
export interface LakeRound {
  /** Some solid ice thins into thin ice when this round starts. */
  openIce: boolean;
  /** How many icicles a wall crash shakes loose. */
  icicles: number;
  /** The warning shake before an icicle lets go (ms). */
  warnMs: number;
}

/** The warning is never shorter than this, hard mode or not: a kid has to see it. */
const MIN_WARN_MS = 450;
const BASE_WARN_MS = 700;

/**
 * The lake for `round` (0 is the first). Round 2 (index 1) drops 2 icicles a crash, round 3 drops 3;
 * `pushOf` (each difficulty above 10, hard mode counting 3) adds one icicle from 3 on and shortens the warning.
 */
export function lakeRound(round: number, tuning: TuningInput): LakeRound {
  if (round <= 0) return { openIce: false, icicles: 0, warnMs: 0 };
  const push = pushOf(tuningOf(tuning), 0);
  const base = round === 1 ? 2 : 3;
  return { openIce: true, icicles: base + (push >= 3 ? 1 : 0), warnMs: Math.max(MIN_WARN_MS, BASE_WARN_MS - 40 * push) };
}

/** A stretch of solid ice must be at least this long to open, and this many tiles in its middle open. */
const MIN_OPENABLE_RUN = 7;
const OPENED_TILES = 3;

/**
 * Which tiles of the lake's floor row (wall to wall) thin out in round 2: the middle
 * of each stretch of solid ice that has thin ice on both sides and is long enough to leave ground either side of the opening.
 * The stretches against the walls stay solid (the banana crashes there and Arni dodges there).
 */
export function iceOpenings(floor: readonly (TileKind | null)[]): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < floor.length) {
    if (floor[i] !== "ice") {
      i++;
      continue;
    }
    let j = i;
    while (j < floor.length && floor[j] === "ice") j++;
    const inner = i > 0 && j < floor.length;
    if (inner && j - i >= MIN_OPENABLE_RUN) {
      const start = i + Math.floor((j - i - OPENED_TILES) / 2);
      for (let k = 0; k < OPENED_TILES; k++) out.push(start + k);
    }
    i = j;
  }
  return out;
}

/** Icicles are this many tiles apart (Arni can slip between), starting this far in from the wall. */
const ICICLE_FIRST_TILES = 2;
const ICICLE_SPACING_TILES = 3;

/** The columns icicles drop in after a crash into the left (`side` -1) or right (1) wall of an arena `leftTx`–`rightTx`, nearest the wall first. */
export function crashIcicleColumns(leftTx: number, rightTx: number, side: -1 | 1, count: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    const off = ICICLE_FIRST_TILES + ICICLE_SPACING_TILES * k;
    const tx = side < 0 ? leftTx + off : rightTx - off;
    if (tx > leftTx && tx < rightTx) out.push(tx);
  }
  return out;
}
