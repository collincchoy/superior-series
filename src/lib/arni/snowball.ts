import type { Rect } from "./combat.js";

/**
 * Snowpeel's snowballs (World 3; Arni 2 preview only). Lobbed like a peel;
 * once one lands it rolls on the way it was thrown, growing as it goes,
 * and bursts against a wall or after a while.
 */
export const SNOWBALL = {
  startRadius: 10,
  maxRadius: 30,
  /** Radius gained per px rolled. */
  growPerPx: 0.07,
  rollSpeed: 240,
  rollAccel: 700,
  lifeMs: 5000,
  /** Thrown to land this far short of Arni, so it rolls the rest of the way at him. */
  landShortPx: 224,
} as const;

export interface Snowball {
  /** Which way it was thrown (and rolls). */
  dir: 1 | -1;
  rolling: boolean;
  /** Rolling speed (px/s); in the air the physics body flies it. */
  vx: number;
  radius: number;
  rolledPx: number;
  ageMs: number;
  burst: boolean;
}

export function newSnowball(dir: 1 | -1): Snowball {
  return { dir, rolling: false, vx: 0, radius: SNOWBALL.startRadius, rolledPx: 0, ageMs: 0, burst: false };
}

export function stepSnowball(b: Snowball, dtMs: number, sense: { grounded: boolean; wallAhead: boolean }): Snowball {
  if (b.burst) return b;
  const s = { ...b, ageMs: b.ageMs + dtMs };
  if (s.ageMs >= SNOWBALL.lifeMs) return { ...s, burst: true };
  if (!s.rolling) {
    if (!sense.grounded) return s;
    s.rolling = true;
    s.vx = s.dir * SNOWBALL.rollSpeed * 0.5;
  }
  if (sense.wallAhead) return { ...s, burst: true };
  const dt = dtMs / 1000;
  const target = s.dir * SNOWBALL.rollSpeed;
  s.vx = s.vx < target ? Math.min(target, s.vx + SNOWBALL.rollAccel * dt) : Math.max(target, s.vx - SNOWBALL.rollAccel * dt);
  s.rolledPx += Math.abs(s.vx) * dt;
  s.radius = Math.min(SNOWBALL.maxRadius, SNOWBALL.startRadius + s.rolledPx * SNOWBALL.growPerPx);
  return s;
}

/** Where to aim a snowball (relative to the thrower), given where Arni is. */
export function snowballLandingDx(arniDx: number): number {
  const short = Math.abs(arniDx) - SNOWBALL.landShortPx;
  const d = short > Math.abs(arniDx) / 2 ? short : Math.abs(arniDx) / 2;
  return Math.sign(arniDx) * d;
}

/** The part that hurts Arni: the ball, sitting on the ground at (centerX, feetY). */
export function snowballRect(b: Snowball, centerX: number, feetY: number): Rect {
  return { left: centerX - b.radius, right: centerX + b.radius, top: feetY - 2 * b.radius, bottom: feetY };
}
