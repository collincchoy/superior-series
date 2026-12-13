import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";

/**
 * Ice breath (amber `i`, World 3; Arni 2 preview only). SPECIAL blows a
 * short puff of frost; the first minion it touches freezes into a block of
 * ice Arni can stand on (a step, or a plug for a hazard), then thaws.
 */
export const FREEZE = {
  /** How long a minion stays frozen. */
  ms: 6000,
  /** It shakes and flickers for this long before it thaws. */
  thawWarnMs: 1200,
} as const;

export const BREATH = {
  /** The puff's speed and how far it goes (px). */
  speed: 560,
  rangePx: 4 * TILE_SIZE,
} as const;

/** Is a frozen minion (with `msLeft` to go) about to thaw? */
export function thawing(msLeft: number): boolean {
  return msLeft > 0 && msLeft < FREEZE.thawWarnMs;
}

/** The block a frozen minion becomes: one tile, standing where its feet were. */
export function frozenBlockRect(centerX: number, feetY: number): Rect {
  return { left: centerX - TILE_SIZE / 2, right: centerX + TILE_SIZE / 2, top: feetY - TILE_SIZE, bottom: feetY };
}

// ── Kicking the ice ─────────────────────────────────────────────

/** A whip on a frozen minion kicks its block sliding: it flattens what it runs into, and shatters at a wall. */
export const KICK = {
  /** Sliding speed (px/s). */
  speed: 620,
  /** It shatters after sliding this far (so it can't clear a level off-screen). */
  maxPx: 12 * TILE_SIZE,
  /** Falling off a ledge (px/s²). */
  gravity: 1800,
} as const;

export interface KickedBlock {
  /** Centre x and feet (bottom) y. */
  x: number;
  feetY: number;
  dir: 1 | -1;
  vy: number;
  travelled: number;
}

/** Which way a kick sends a block: away from Arni, or the way he faces when he's right on top of it. */
export function kickDir(blockX: number, arniX: number, facing: 1 | -1): 1 | -1 {
  const dx = blockX - arniX;
  if (Math.abs(dx) < 8) return facing;
  return dx > 0 ? 1 : -1;
}

export function startKick(x: number, feetY: number, dir: 1 | -1): KickedBlock {
  return { x, feetY, dir, vy: 0, travelled: 0 };
}

/**
 * One frame of a kicked block. `solid(left, top, right, bottom)`: does that box touch solid ground?
 * `levelBottom`: past this it has fallen out. Ends at a wall, at its full slide, or out of the level.
 */
export function stepKick(
  k: KickedBlock,
  dtMs: number,
  solid: (left: number, top: number, right: number, bottom: number) => boolean,
  levelBottom: number,
): { block: KickedBlock; end: "wall" | "far" | "fell" | null } {
  const half = TILE_SIZE / 2;
  const dt = dtMs / 1000;
  const step = KICK.speed * dt * k.dir;
  const x = k.x + step;
  // A little off the floor, so the ground it slides on isn't a wall.
  if (solid(x - half, k.feetY - TILE_SIZE, x + half, k.feetY - 2)) return { block: k, end: "wall" };
  let vy = k.vy + KICK.gravity * dt;
  let feetY = k.feetY + vy * dt;
  if (solid(x - half + 2, feetY - 2, x + half - 2, feetY)) {
    // Landed (or still on the ground): its feet sit on the top of the tile they sank into.
    feetY = Math.floor(feetY / TILE_SIZE) * TILE_SIZE;
    vy = 0;
  }
  const block = { ...k, x, feetY, vy, travelled: k.travelled + Math.abs(step) };
  if (feetY - TILE_SIZE > levelBottom) return { block, end: "fell" };
  if (block.travelled >= KICK.maxPx) return { block, end: "far" };
  return { block, end: null };
}
