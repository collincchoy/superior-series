/**
 * Captain Plantain's cannonballs (Arni 2 preview only): pure flight rules.
 *
 * Dry, a ball flies fast with a gentle arc. In water it slows quickly and
 * sinks: below `sinkBelowSpeed` it has sunk (a harmless dud). Arni can whip a
 * live ball back, underwater too (while it is not yet sunk). Decision: a
 * whipped ball ignores the water (no drag, no sinking), so the one the
 * player owns always gets there. Only a whipped ball hurts the Captain.
 */
import type { Rect } from "./combat.js";

export const CANNON = {
  /** Side of the ball's box (px). */
  size: 28,
  /** Dry gravity (px/s²): a gentle arc. */
  gravity: 220,
  /** Water slows a ball by this much per second (exponential), and pulls it down. */
  wetDrag: 2.6,
  wetSink: 140,
  /** In water and slower than this: sunk. */
  sinkBelowSpeed: 70,
  reflectSpeed: 560,
  maxAgeMs: 7000,
} as const;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
  sunk: boolean;
  ageMs: number;
}

interface Pt {
  x: number;
  y: number;
}

function aimed(from: Pt, to: Pt, speed: number): { vx: number; vy: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return { vx: speed, vy: 0 };
  return { vx: (dx / d) * speed, vy: (dy / d) * speed };
}

/** Aimed so that, flying dry, it arrives at `to` despite the arc (a little lift against gravity). */
export function launchBall(from: Pt, to: Pt, speed: number): Ball {
  let v = aimed(from, to, speed);
  for (let i = 0; i < 4; i++) {
    // The time to get there at the horizontal speed so far, and the lift that cancels the drop over it.
    const flight = Math.abs(v.vx) > 1e-6 ? Math.abs(to.x - from.x) / Math.abs(v.vx) : Math.abs(to.y - from.y) / speed;
    v = aimed(from, { x: to.x, y: to.y - 0.5 * CANNON.gravity * flight * flight }, speed);
  }
  return { x: from.x, y: from.y, ...v, reflected: false, sunk: false, ageMs: 0 };
}

export function stepBall(b: Ball, dtMs: number, wet: boolean): Ball {
  const dt = dtMs / 1000;
  let { vx, vy } = b;
  let sunk = b.sunk;
  if (b.reflected) {
    // Straight and fast, water or not.
  } else if (wet) {
    const f = Math.exp(-CANNON.wetDrag * dt);
    vx *= f;
    vy = vy * f + CANNON.wetSink * dt;
    if (Math.hypot(vx, vy) < CANNON.sinkBelowSpeed) sunk = true;
  } else if (sunk) {
    vx = 0;
    vy += CANNON.gravity * dt;
  } else {
    vy += CANNON.gravity * dt;
  }
  return { ...b, x: b.x + vx * dt, y: b.y + vy * dt, vx, vy, sunk, ageMs: b.ageMs + dtMs };
}

export function ballRect(b: Ball): Rect {
  const h = CANNON.size / 2;
  return { left: b.x - h, right: b.x + h, top: b.y - h, bottom: b.y + h };
}

/** Can it hurt Arni? Not a whipped ball, not a sunk one. */
export function ballDangerous(b: Ball): boolean {
  return !b.reflected && !b.sunk;
}

/** Can Arni whip it back? A live ball of the Captain's, in air or water. */
export function canReflect(b: Ball): boolean {
  return !b.reflected && !b.sunk;
}

export function reflectBall(b: Ball, target: Pt): Ball {
  return { ...b, ...aimed(b, target, CANNON.reflectSpeed), reflected: true, sunk: false };
}

export function ballExpired(b: Ball): boolean {
  return b.ageMs >= CANNON.maxAgeMs;
}

/** How far (px) a ball fired at `speed` gets through water before it sinks. */
export function underwaterRange(speed: number): number {
  return Math.max(0, (speed - CANNON.sinkBelowSpeed) / CANNON.wetDrag);
}
