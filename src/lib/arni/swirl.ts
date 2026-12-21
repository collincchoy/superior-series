import { TILE_SIZE } from "./constants.js";

/**
 * Swirl currents (Starry Encore, world 4-B; Arni 2 preview only): a disc of
 * night sky that carries Arni round in a circle, like the Lagoon's water
 * current turned into a whirlpool. Each is data (a centre tile, a radius in
 * tiles, a spin direction) placed with a legend char (level/legend.ts).
 *
 * `swirlPush` is a unit-ish vector field: tangent to the circle round the
 * centre, strongest in the middle band, soft at the very centre and fading
 * out to nothing at the rim, plus a small pull inward so he rides round
 * instead of being flung out. player.ts turns it into speed: sideways like a
 * tailwind (Arni's own steering still adds to it), up like an updraft and
 * down like a gentle fall. He can steer and jump out of it.
 */
export type SwirlSpin = "cw" | "ccw";

export interface SwirlDef {
  tx: number;
  ty: number;
  /** Radius in tiles. */
  r: number;
  spin: SwirlSpin;
}

export const SWIRL = {
  /** Where the full push starts and stops, as a fraction of the radius (0 at the centre and rim). */
  bandFrom: 0.3,
  bandTo: 0.8,
  /** The inward pull, as a fraction of the push (it only keeps Arni near the ring). */
  inward: 0.2,
  /** Speed added to Arni's own at full push (px/s), sideways and vertically. */
  speed: 260,
  /** Upward acceleration at full push (px/s²): like an updraft's, enough to carry him up the rising side at a walk. */
  lift: 5200,
  /** The fastest he rises in one (px/s). */
  maxRise: 460,
  /** Downward acceleration at full push (px/s²) on the falling side. */
  sink: 1200,
  /** The fastest he falls anywhere inside one (px/s): it carries him down its falling side instead of slamming him. */
  maxSink: 420,
  /** How hard it slows a faster fall to that (px/s²; more than gravity's pull). */
  catch: 9000,
} as const;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** The push at a point (px in the world): x and y in roughly -1…1; {0,0} outside the radius. */
export function swirlPush(s: SwirlDef, x: number, y: number): { x: number; y: number } {
  const dx = x - (s.tx + 0.5) * TILE_SIZE;
  const dy = y - (s.ty + 0.5) * TILE_SIZE;
  const radius = s.r * TILE_SIZE;
  const d = Math.hypot(dx, dy);
  if (d >= radius || d === 0) return { x: 0, y: 0 };
  const u = d / radius;
  const k = smooth(u / SWIRL.bandFrom) * (1 - smooth((u - SWIRL.bandTo) / (1 - SWIRL.bandTo)));
  const ux = dx / d;
  const uy = dy / d;
  // Clockwise on screen (y down): at the top (0,-1) the push is right (1,0).
  const sign = s.spin === "cw" ? 1 : -1;
  return {
    x: k * (-uy * sign - ux * SWIRL.inward),
    y: k * (ux * sign - uy * SWIRL.inward),
  };
}

/** The combined push of every swirl at a point (clamped to one swirl's strength), or null when there's none. */
export function swirlPushAt(swirls: readonly SwirlDef[], x: number, y: number): { x: number; y: number } | null {
  let sx = 0;
  let sy = 0;
  let any = false;
  for (const s of swirls) {
    const p = swirlPush(s, x, y);
    if (p.x === 0 && p.y === 0) continue;
    sx += p.x;
    sy += p.y;
    any = true;
  }
  if (!any) return null;
  const m = Math.hypot(sx, sy);
  return m > 1 ? { x: sx / m, y: sy / m } : { x: sx, y: sy };
}

/**
 * What the reachability model credits a swirl with: a lift column up its rising
 * side (the left for clockwise, the right for anticlockwise), as an updraft's:
 * Arni rides up it to `top` and leaves like a jump from there. The column's
 * bottom is as low as the disc goes there (he can step into it from the ground);
 * its top is only a little above the centre (about a third of the radius), because
 * that is as high as a ride at a run reliably takes him (swirl.test.ts rides it).
 * The model never promises more than the swirl gives.
 */
export function swirlLiftColumn(s: SwirlDef): { tx: number; top: number; bottom: number } {
  const off = Math.max(1, Math.round(s.r * 0.6));
  const half = Math.max(1, Math.floor(Math.sqrt(Math.max(0, s.r * s.r - off * off)) * 0.8));
  const up = Math.max(1, Math.floor(s.r * 0.35));
  return { tx: s.tx + (s.spin === "cw" ? -off : off), top: s.ty - up, bottom: s.ty + half };
}
