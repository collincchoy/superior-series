/**
 * World 5's terrain (Arni 2, preview-only levels), as pure rules the scene
 * systems drive:
 *  - clouds (`+`): one-way platforms like branches; landing on one gives a
 *    small squash and a puff (no bounce, and no dropping through);
 *  - bobbing islands (`Q`): solid slabs that bob slowly up and down;
 *  - balloon platforms (`0`): wobble for a moment after Arni lands, pop, and
 *    grow back a few seconds later (never into Arni), like thin ice.
 */
import { TILE_SIZE as T } from "./constants.js";

/** What a landing on a cloud looks like. It never bounces Arni. */
export const CLOUD = {
  /** The tile squashes to this much of its height… */
  squashScaleY: 0.8,
  /** …and springs back over this long. */
  squashMs: 140,
  /** Little white puffs at his feet. */
  puffCount: 5,
} as const;

// ── Bobbing islands ────────────────────────────────────────────────

/**
 * An island's top sits at the top of its spawn cell when it's at rest; it
 * bobs `bobTiles` above and below that, so it travels twice that in all.
 */
export const ISLAND = {
  widthTiles: 3,
  heightPx: 40,
  bobTiles: 1.5,
  periodMs: 6000,
} as const;

/** Where an island starts in its bob, from its column, so a row of them doesn't move in step. */
export function islandPhaseMs(tx: number): number {
  return (tx * 1700) % ISLAND.periodMs;
}

/** Offset from the spawn position at time `tMs` (negative y is up). Smooth, only vertical. */
export function islandOffset(tMs: number, phaseMs: number): { dx: number; dy: number } {
  const w = (2 * Math.PI) / ISLAND.periodMs;
  const s = Math.sin(w * (tMs + phaseMs));
  return { dx: 0, dy: -ISLAND.bobTiles * T * s };
}

/** Velocity (px/s) along the path at `tMs`: the derivative of islandOffset. */
export function islandVelocity(tMs: number, phaseMs: number): { vx: number; vy: number } {
  const w = (2 * Math.PI) / ISLAND.periodMs;
  return { vx: 0, vy: -ISLAND.bobTiles * T * w * Math.cos(w * (tMs + phaseMs)) * 1000 };
}

// ── Balloon platforms ──────────────────────────────────────────────

export const BALLOON = {
  /** From Arni's landing until it pops. */
  wobbleMs: 1000,
  /** Gone for this long after popping, then it grows back. */
  regrowMs: 4000,
} as const;

export interface BalloonState {
  phase: "steady" | "wobble" | "popped";
  /** Time in the current phase. */
  ms: number;
}

export type BalloonEvent = "pop" | "grow" | null;

/** Arni (or anything heavy) landed on it: a steady balloon starts to wobble. Any other state is unchanged. */
export function landOnBalloon(s: BalloonState): BalloonState {
  return s.phase === "steady" ? { phase: "wobble", ms: 0 } : s;
}

/**
 * Advance a balloon by `dtMs`. It pops once the wobble has run its course and
 * grows back after `regrowMs`, but only while nobody is in its cell
 * (`blocked`), so it never grows back into Arni.
 */
export function stepBalloon(s: BalloonState, dtMs: number, o: { blocked: boolean }): { state: BalloonState; event: BalloonEvent } {
  if (s.phase === "steady") return { state: s, event: null };
  const ms = s.ms + dtMs;
  if (s.phase === "wobble") {
    return ms >= BALLOON.wobbleMs ? { state: { phase: "popped", ms: 0 }, event: "pop" } : { state: { phase: "wobble", ms }, event: null };
  }
  if (ms >= BALLOON.regrowMs && !o.blocked) return { state: { phase: "steady", ms: 0 }, event: "grow" };
  return { state: { phase: "popped", ms }, event: null };
}

/** Does this body overlap the balloon's cell? (Touching edges don't count.) */
export function balloonCellBlocked(tx: number, ty: number, body: { left: number; right: number; top: number; bottom: number }): boolean {
  return body.left < (tx + 1) * T && body.right > tx * T && body.top < (ty + 1) * T && body.bottom > ty * T;
}

/** How far a wobbling balloon tilts (degrees), `ms` after the landing: it shakes faster and wider as it goes. */
export function balloonWobbleAngle(ms: number): number {
  const k = Math.min(1, Math.max(0, ms / BALLOON.wobbleMs));
  return Math.sin(ms / (70 - 30 * k)) * (1.5 + 5 * k);
}
