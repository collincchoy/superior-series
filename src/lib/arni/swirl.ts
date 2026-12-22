import { TILE_SIZE } from "./constants.js";

/**
 * Swirl currents (Starry Encore, world 4-B; Arni 2 preview only): a disc of
 * night sky that carries Arni round in a circle, like the Lagoon's water
 * current turned into a whirlpool. Each is data (a centre tile, a radius in
 * tiles, a spin direction) placed with a legend char (level/legend.ts).
 *
 * `swirlPush` is a unit-ish vector field: tangent to the circle round the
 * centre, strongest in the middle band, soft at the very centre and fading
 * out to nothing at the rim, plus a small pull inward. On the ground it is a
 * tailwind, and its rising side lifts Arni off his feet.
 *
 * In the air he rides (`swirlRideAt`, player.ts): it holds him up and carries
 * him round and round a ring inside the disc for as long as he likes.
 *  - Holding ◀ or ▶ breaks out on that side, so just running on always works.
 *  - JUMP throws him out the way he is going.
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
  /** Speed added to Arni's own at full push (px/s) while he is on the ground. */
  speed: 260,
  /** Upward acceleration at full push (px/s²) on the rising side: takes him off his feet. */
  lift: 5200,
  /** The push must be at least this much upward to lift him, so he never hovers at the rim. */
  liftFrom: 0.3,
  /** The ring he rides, as a fraction of the radius. */
  ring: 0.6,
  /** How fast it carries him round (px/s). */
  rideSpeed: 400,
  /** How hard it holds him to the ride (px/s²): far more than gravity. */
  grip: 5200,
  /** The pull back to the ring: px/s for every px he is off it, and the most it gives. */
  centre: 5,
  centreMax: 280,
  /** Where the hold starts to fade, as a fraction of the radius (gone at the rim). */
  holdTo: 0.8,
  /** Speed ◀ ▶ add (px/s): `nudge` across the ring, `breakaway` when they point out of it (which also lets go of the ring). */
  nudge: 90,
  breakaway: 340,
  /** How far outward (0–1) ◀ ▶ must point to break away. */
  breakFrom: 0.2,
  /** Breaking out on the falling side, the ride drops him this much slower. */
  breakSink: 0.4,
  /** JUMP: thrown out at this speed the way he is going, plus a kick upward (px/s). */
  launch: 860,
  launchUp: 300,
  /** He must have ridden this long (ms) first, so the jump that took him in isn't also the one that throws him out. */
  launchAfterMs: 100,
  /** After a launch that swirl leaves him alone until he is out of it, or for this long (ms). Another one catches him at once. */
  launchLockMs: 800,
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

/** What a swirl does to Arni at a point: the push (on the ground) and the ride (in the air). */
export interface SwirlPull {
  /** Which swirl has him (its place in the level's list). */
  id: number;
  x: number;
  y: number;
  /** Which way the ride goes here (a unit vector). */
  alongX: number;
  alongY: number;
  /** Straight out from the centre (a unit vector). */
  outX: number;
  outY: number;
  /** How far outside the ring he is (px; negative inside it). */
  offRing: number;
  /** How firmly he is held: 1 inside, fading to 0 at the rim. */
  hold: number;
}

/** The pull at a point, or null outside every swirl. Where two overlap, the one that holds him firmest has the ride. */
export function swirlRideAt(swirls: readonly SwirlDef[], x: number, y: number): SwirlPull | null {
  let best: SwirlPull | null = null;
  for (const s of swirls) {
    const dx = x - (s.tx + 0.5) * TILE_SIZE;
    const dy = y - (s.ty + 0.5) * TILE_SIZE;
    const radius = s.r * TILE_SIZE;
    const d = Math.hypot(dx, dy);
    if (d >= radius) continue;
    const hold = 1 - smooth((d / radius - SWIRL.holdTo) / (1 - SWIRL.holdTo));
    if (best && best.hold >= hold) continue;
    // Dead centre has no "out": any will do, and the ring's pull takes him on from there.
    const outX = d > 0 ? dx / d : 0;
    const outY = d > 0 ? dy / d : -1;
    const sign = s.spin === "cw" ? 1 : -1;
    best = { id: swirls.indexOf(s), x: 0, y: 0, alongX: -outY * sign, alongY: outX * sign, outX, outY, offRing: d - radius * SWIRL.ring, hold };
  }
  if (!best) return null;
  const push = swirlPushAt(swirls, x, y);
  return push ? { ...best, x: push.x, y: push.y } : best;
}

/** One step of the ride: Arni's new velocity, `dir` being ◀ (-1), ▶ (1) or neither. */
export function rideStep(p: SwirlPull, vx: number, vy: number, dir: number, gravity: number, dt: number): { vx: number; vy: number } {
  const breaking = dir * p.outX > SWIRL.breakFrom;
  const centre = breaking ? 0 : Math.min(SWIRL.centreMax, Math.max(-SWIRL.centreMax, -p.offRing * SWIRL.centre));
  const wantX = p.alongX * SWIRL.rideSpeed + p.outX * centre + dir * (breaking ? SWIRL.breakaway : SWIRL.nudge);
  const wantY = p.alongY * SWIRL.rideSpeed * (breaking && p.alongY > 0 ? SWIRL.breakSink : 1) + p.outY * centre;
  const grip = SWIRL.grip * p.hold * dt;
  const toward = (from: number, to: number) => (from < to ? Math.min(to, from + grip) : Math.max(to, from - grip));
  return { vx: toward(vx, wantX), vy: toward(vy, wantY) + gravity * (1 - p.hold) * dt };
}

/** JUMP in a swirl: thrown out the way he is going, never down at the ground. */
export function swirlLaunch(vx: number, vy: number): { vx: number; vy: number } {
  const v = Math.hypot(vx, vy) || 1;
  return { vx: (vx / v) * SWIRL.launch, vy: Math.min(0, (vy / v) * SWIRL.launch) - SWIRL.launchUp };
}

/**
 * What the reachability model credits a swirl with: a lift column up its rising
 * side (the left for clockwise, the right for anticlockwise), as an updraft's:
 * Arni rides up it to `top` and leaves like a jump from there. The column's
 * bottom is as low as the disc goes there (he can step into it from the ground);
 * its top is the top of the ring he rides (swirl.test.ts rides it), and JUMP
 * throws him higher from there than the plain jump the model counts on.
 */
export function swirlLiftColumn(s: SwirlDef): { tx: number; top: number; bottom: number } {
  const off = Math.max(1, Math.round(s.r * 0.6));
  const half = Math.max(1, Math.floor(Math.sqrt(Math.max(0, s.r * s.r - off * off)) * 0.8));
  const up = Math.max(1, Math.floor(s.r * SWIRL.ring));
  return { tx: s.tx + (s.spin === "cw" ? -off : off), top: s.ty - up, bottom: s.ty + half };
}
