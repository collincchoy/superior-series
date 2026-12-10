/**
 * Calm respawns: when Arni respawns at the start or a checkpoint, the living minions near the spot
 * go back to their placed position, asleep (preview only). Which ones is decided here; the scene
 * (Enemies.resetNear) applies it.
 */
import { overlaps, type Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";

/** Minions within this many tiles of the respawn spot are reset. */
export const RESET_TILES = 10;

export interface ResetCandidate {
  /** Where it is now (px, centre x and feet y). */
  x: number;
  y: number;
  /** Where the level map placed it (px); null for summons and splits, which have no placed spot. */
  placedAt: { x: number; y: number } | null;
  /** Its body box if it stood on its placed spot. */
  placedRect: Rect;
  /** Not defeated and not removed. */
  alive: boolean;
  /** A fainted goat: it lies stiff as a platform and is harmless. */
  fainted: boolean;
}

export interface ResetContext {
  preview: boolean;
  /** Arni's box after the respawn. */
  arni: Rect;
  /** The boss arena's x span (px) while its fight is on; null otherwise. */
  arena: { left: number; right: number } | null;
}

/** Indices of the candidates that reset. */
export function minionsToReset(spot: { x: number; y: number }, cands: readonly ResetCandidate[], ctx: ResetContext): number[] {
  const out: number[] = [];
  if (!ctx.preview) return out;
  const range = RESET_TILES * TILE_SIZE;
  const near = (p: { x: number; y: number }): boolean => Math.abs(p.x - spot.x) <= range && Math.abs(p.y - spot.y) <= range;
  const inArena = (x: number): boolean => ctx.arena !== null && x >= ctx.arena.left && x <= ctx.arena.right;
  cands.forEach((c, i) => {
    if (!c.alive || c.fainted || !c.placedAt) return;
    if (!near(c) && !near(c.placedAt)) return;
    if (inArena(c.x) || inArena(c.placedAt.x)) return;
    if (overlaps(c.placedRect, ctx.arni)) return;
    out.push(i);
  });
  return out;
}
