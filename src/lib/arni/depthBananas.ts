/**
 * Depth bananas (Arni 2 preview only): in phase 3 of Captain Plantain's fight
 * the whole deck is under water, and he also drops slow, sinking bananas that
 * drift down through it. Pure rules here; the scene (systems/DepthBananas.ts)
 * only draws and hurts. They are slow and sway a little, so they can be
 * dodged with the doggy-paddle alone; each costs one heart; only a few are
 * out at once (cheap on old iPads). They can't be whipped away.
 */
import type { Rect } from "./combat.js";

export const DEPTH = {
  /** Side of the banana's box (px). */
  size: 30,
  /** A banana dropped straight over Arni leaves at least this much water between it and his head. */
  minWarnGapPx: 50,
  /** Sideways wobble as it sinks (px) and its rate (rad/s). */
  swayAmp: 14,
  swayRate: 2.2,
  /** Over Arni by up to this much either way. */
  jitterPx: 36,
  /** When there's no room above him, it comes in this far beside him (min, extra). */
  besideMinPx: 80,
  besideExtraPx: 60,
  maxAgeMs: 9000,
} as const;

export interface DepthBanana {
  /** Where it started sideways; `x` is that plus the sway. */
  x0: number;
  x: number;
  y: number;
  /** Sinking speed (px/s). */
  sink: number;
  ageMs: number;
}

export interface SpawnInput {
  surfaceY: number;
  arni: Rect;
  arenaLeft: number;
  arenaRight: number;
  sink: number;
  rand: () => number;
}

/**
 * Where a new banana starts: just under the surface, over Arni (with room to see it coming) or, when he's
 * too near the surface for that, beside him. Null when Arni is out of the water (nothing to threaten).
 */
export function spawnDepthBanana(i: SpawnInput): DepthBanana | null {
  if (i.arni.bottom <= i.surfaceY) return null;
  const half = DEPTH.size / 2;
  const y = i.surfaceY + half + 2;
  const ax = (i.arni.left + i.arni.right) / 2;
  const roomAbove = i.arni.top - (y + half);
  let x: number;
  if (roomAbove >= DEPTH.minWarnGapPx) x = ax + (i.rand() * 2 - 1) * DEPTH.jitterPx;
  else {
    const side = i.rand() < 0.5 ? -1 : 1;
    x = ax + side * (DEPTH.besideMinPx + i.rand() * DEPTH.besideExtraPx);
  }
  x = Math.max(i.arenaLeft + half + DEPTH.swayAmp, Math.min(i.arenaRight - half - DEPTH.swayAmp, x));
  return { x0: x, x, y, sink: i.sink, ageMs: 0 };
}

export function stepDepthBanana(b: DepthBanana, dtMs: number): DepthBanana {
  const ageMs = b.ageMs + dtMs;
  return { ...b, y: b.y + (b.sink * dtMs) / 1000, x: b.x0 + Math.sin((ageMs / 1000) * DEPTH.swayRate) * DEPTH.swayAmp, ageMs };
}

export function depthBananaRect(b: DepthBanana): Rect {
  const h = DEPTH.size / 2;
  return { left: b.x - h, right: b.x + h, top: b.y - h, bottom: b.y + h };
}

/** Room for one more? (The count is capped.) */
export function canDropDepth(alive: number, max: number): boolean {
  return alive < max;
}
