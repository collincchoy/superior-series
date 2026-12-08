/**
 * Depth bananas (Arni 2 preview only): in phase 3 of Captain Plantain's fight
 * the whole deck is under water, and he also drops slow, sinking bananas that
 * drift down through it. Pure rules here; the scene (systems/DepthBananas.ts)
 * only draws and hurts. They are slow and sway a little, so they can be
 * dodged with the doggy-paddle alone; each costs one heart; only a few are
 * out at once (cheap on old iPads). They can't be whipped away.
 */
import type { Rect } from "./combat.js";
import { SWIM } from "./tuning.js";

export const DEPTH = {
  /** Side of the banana's box (px). */
  size: 30,
  /** Sideways wobble as it sinks (px) and its rate (rad/s). */
  swayAmp: 14,
  swayRate: 2.2,
  /** A ripple shows at the surface this long before the banana starts to sink. */
  telegraphMs: 600,
  /** Spare room (px) on top of the exact clearance. */
  margin: 12,
  /** Dropped over Arni by up to this much either way (only when he has the time to get out of the way). */
  jitterPx: 36,
  /** Beside him: the clearance plus up to this much more. */
  besideExtraPx: 60,
  /** The fastest he can swim up toward it (fins; a stroke is slower). */
  maxUpSpeed: Math.max(SWIM.strokeSpeed, SWIM.finSpeed),
  maxAgeMs: 9000,
} as const;

/** Arni's half width (px) as far as a banana is concerned. */
const ARNI_HALF = 15;
/** How far apart (px) the centres must be for a banana's whole sway path to miss Arni. */
export const DEPTH_CLEAR = DEPTH.size / 2 + ARNI_HALF + DEPTH.swayAmp;
/** The time (ms) a doggy-paddle sidestep needs to get out of a banana's path: the distance, plus getting up to speed. */
export const DEPTH_SIDESTEP_MS = (DEPTH_CLEAR / SWIM.paddleSpeed + SWIM.paddleSpeed / SWIM.paddleAccel) * 1000;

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
 * Can Arni get out of this banana's way if it starts sinking now? Yes when its whole path is beside him
 * (it only sinks, so it can't touch him unless he swims into it), or when it's above him with time to
 * sidestep even if he's stroking up into it as fast as he can.
 */
export function depthDodgeable(b: DepthBanana, arni: Rect): boolean {
  const half = DEPTH.size / 2;
  if (arni.bottom <= b.y - half) return true; // above it: it only sinks away
  const ax = (arni.left + arni.right) / 2;
  if (Math.abs(ax - b.x0) >= DEPTH_CLEAR + DEPTH.margin) return true;
  const gap = arni.top - (b.y + half);
  if (gap <= 0) return false;
  return (gap / (b.sink + DEPTH.maxUpSpeed)) * 1000 >= DEPTH_SIDESTEP_MS;
}

/**
 * Where a new banana will drop (its ripple shows there first): at the surface, over Arni only if he has time
 * to get out of the way, otherwise beside him, never somewhere the arena wall would push it back onto him.
 * Null when there's no such spot (the drop is skipped), or when Arni is out of the water.
 */
export function spawnDepthBanana(i: SpawnInput): DepthBanana | null {
  if (i.arni.bottom <= i.surfaceY) return null;
  const half = DEPTH.size / 2;
  const y = i.surfaceY + half + 2;
  const ax = (i.arni.left + i.arni.right) / 2;
  const lo = i.arenaLeft + half + DEPTH.swayAmp;
  const hi = i.arenaRight - half - DEPTH.swayAmp;
  const make = (x: number): DepthBanana | null => {
    if (x < lo || x > hi) return null; // never clamped back toward him
    const b: DepthBanana = { x0: x, x, y, sink: i.sink, ageMs: 0 };
    return depthDodgeable(b, i.arni) ? b : null;
  };
  const above = make(ax + (i.rand() * 2 - 1) * DEPTH.jitterPx);
  if (above) return above;
  const side = i.rand() < 0.5 ? -1 : 1;
  const d = DEPTH_CLEAR + DEPTH.margin + i.rand() * DEPTH.besideExtraPx;
  return make(ax + side * d) ?? make(ax - side * d);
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
