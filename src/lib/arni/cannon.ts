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
  /** A skipper is pulled down this many times harder than a plain ball, so its hops off the water are low and quick. */
  skipGravityMult: 3,
  /** Off the water a skipper keeps this share of its fall as its bounce, held between these (px/s). */
  skipKeep: 0.55,
  skipMinVy: 170,
  skipMaxVy: 240,
  /** And this share of its forward speed. */
  skipKeepVx: 0.93,
  /** A high lob falls this hard (px/s²), so it goes up steeply and comes down on its mark. */
  lobGravity: 1100,
  /** A missed ball lies on the deck as a dud this long (ms) before it fades: whip it back at him. */
  dudMs: 4000,
  /** A straight shot flies this much faster than the same gun's arcing one. */
  straightBoost: 1.25,
} as const;

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
  sunk: boolean;
  ageMs: number;
  /** Sky Rex's bomb: it bursts into shards this long after launch. */
  fuseMs?: number;
  /** A shard of a burst bomb: its box side (px, default CANNON.size) and how long it lasts (default CANNON.maxAgeMs). */
  size?: number;
  maxAgeMs?: number;
  /** Captain Plantain's roller: it rolls along the floor at a steady speed and can't be whipped back. */
  roll?: boolean;
  /** Covered in spikes: it hurts and can't be whipped back (Sky Rex's shots at the climb). Rollers look the same. */
  spiked?: boolean;
  /** Captain Plantain's skipper: bounces left off the water's surface (it skips like a stone). */
  skips?: number;
  /** A straight shot: no arc in the air. */
  flat?: boolean;
  /** Falls this hard in the air instead of `CANNON.gravity` (a high lob). */
  fall?: number;
  /** A missed ball lying on the deck: harmless, and Arni's to whip back until it fades. */
  dud?: boolean;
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

/** A straight shot at `to`: flat and fast, no arc, so it goes exactly where the cannon points. */
export function straightBall(from: Pt, to: Pt, speed: number): Ball {
  return { x: from.x, y: from.y, ...aimed(from, to, speed), reflected: false, sunk: false, ageMs: 0, flat: true };
}

/** A high lob that comes down on `to` (a spot marked on the deck) `ms` after it is fired. */
export function highLob(from: Pt, to: Pt, ms: number): Ball {
  const t = ms / 1000;
  const g = CANNON.lobGravity;
  return { x: from.x, y: from.y, vx: (to.x - from.x) / t, vy: (to.y - from.y) / t - 0.5 * g * t, reflected: false, sunk: false, ageMs: 0, fall: g };
}

/** A missed ball comes to rest on the deck (its top at `floorTop`) as a dud. */
export function dudBall(b: Ball, floorTop: number): Ball {
  return { x: b.x, y: floorTop - CANNON.size / 2, vx: 0, vy: 0, reflected: false, sunk: false, ageMs: 0, maxAgeMs: CANNON.dudMs, dud: true };
}

/** Does it stay on the floor as a dud when it misses? A cannonball or a skipper does; not a roller, a bomb, its shards or a ball Arni whipped. */
export function leavesDud(b: Ball): boolean {
  return !b.reflected && !b.roll && !b.spiked && b.fuseMs === undefined && b.size === undefined;
}

/** Does it break a crate and keep going? A roller, a skipper (while it's skipping) and a ball Arni whipped do; a cannonball only cracks it and stops. */
export function smashesCrates(b: Ball): boolean {
  return !b.sunk && (b.reflected || b.roll === true || b.skips !== undefined);
}

/** The same shot, as a spiked ball. */
export function spiked(b: Ball): Ball {
  return { ...b, spiked: true };
}

/** A roller, set off from `from` along the floor toward `dir` (it drops to the floor first). */
export function rollBall(from: Pt, dir: -1 | 1, speed: number): Ball {
  return { x: from.x, y: from.y, vx: dir * speed, vy: 0, reflected: false, sunk: false, ageMs: 0, roll: true, fall: CANNON.lobGravity };
}

/** A skipper, fired at a point on the water's surface: it flies straight there, skips off it `skips` times, then sinks. */
export function skipBall(from: Pt, to: Pt, speed: number, skips: number): Ball {
  return { ...aimed(from, to, speed), x: from.x, y: from.y, reflected: false, sunk: false, ageMs: 0, skips, flat: true };
}

/**
 * One step of flight. `wet`: the ball is in water. `floorTop`: for a roller, the top of the floor
 * under it (px), or null over a gap (other balls ignore it).
 */
export function stepBall(b: Ball, dtMs: number, wet: boolean, floorTop: number | null = null): Ball {
  if (b.dud) return { ...b, ageMs: b.ageMs + dtMs };
  const dt = dtMs / 1000;
  let { vx, vy } = b;
  let sunk = b.sunk;
  let skips = b.skips;
  let flat = b.flat;
  // A skipper on its way up out of the water, or still with skips left, isn't slowed by it.
  const skipping = skips !== undefined && !b.reflected && !sunk && wet && (vy <= 0 || skips > 0);
  if (b.reflected) {
    // Straight and fast, water or not.
  } else if (skipping) {
    if (vy > 0 && skips !== undefined && skips > 0) {
      vy = -Math.min(CANNON.skipMaxVy, Math.max(CANNON.skipMinVy, vy * CANNON.skipKeep));
      vx *= CANNON.skipKeepVx;
      skips -= 1;
      flat = undefined;
    } else vy += CANNON.gravity * CANNON.skipGravityMult * dt;
  } else if (b.roll && !wet && !sunk) {
    // It drops off a step like the iron it is.
    vy += (b.fall ?? CANNON.gravity) * dt;
    const half = (b.size ?? CANNON.size) / 2;
    if (floorTop !== null && vy >= 0 && b.y + half + vy * dt >= floorTop) {
      return { ...b, x: b.x + vx * dt, y: floorTop - half, vx, vy: 0, ageMs: b.ageMs + dtMs };
    }
  } else if (wet) {
    const f = Math.exp(-CANNON.wetDrag * dt);
    vx *= f;
    vy = vy * f + CANNON.wetSink * dt;
    if (Math.hypot(vx, vy) < CANNON.sinkBelowSpeed) sunk = true;
  } else if (sunk) {
    vx = 0;
    vy += CANNON.gravity * dt;
  } else if (b.fall !== undefined) {
    // The exact arc (not the frame-by-frame one), so a lob lands on its mark at any frame rate.
    return { ...b, x: b.x + vx * dt, y: b.y + vy * dt + 0.5 * b.fall * dt * dt, vy: vy + b.fall * dt, ageMs: b.ageMs + dtMs };
  } else if (!b.flat) {
    vy += CANNON.gravity * (skips !== undefined ? CANNON.skipGravityMult : 1) * dt;
  }
  return { ...b, x: b.x + vx * dt, y: b.y + vy * dt, vx, vy, sunk, ageMs: b.ageMs + dtMs, ...(skips !== undefined ? { skips, flat } : {}) };
}

export function ballRect(b: Ball): Rect {
  const h = (b.size ?? CANNON.size) / 2;
  return { left: b.x - h, right: b.x + h, top: b.y - h, bottom: b.y + h };
}

/** Can it hurt Arni? Not a whipped ball, a sunk one or a dud. */
export function ballDangerous(b: Ball): boolean {
  return !b.reflected && !b.sunk && !b.dud;
}

/** Can Arni whip it back? A dud, or a live plain ball or skipper, in air or water (not a roller, a spiked ball, a bomb or a shard). */
export function canReflect(b: Ball): boolean {
  return !b.reflected && !b.sunk && !b.roll && !b.spiked && b.fuseMs === undefined && b.size === undefined;
}

export function reflectBall(b: Ball, target: Pt): Ball {
  // A dud starts its flight afresh: its time on the deck doesn't count against it.
  const from: Ball = b.dud ? { x: b.x, y: b.y, vx: 0, vy: 0, reflected: false, sunk: false, ageMs: 0 } : b;
  return { ...from, ...aimed(b, target, CANNON.reflectSpeed), reflected: true, sunk: false };
}

export function ballExpired(b: Ball): boolean {
  return b.ageMs >= (b.maxAgeMs ?? CANNON.maxAgeMs);
}

/** The fuse's last stretch, when a bomb blinks (ms), and how fast it blinks at the start and the end of it. */
const BOMB_WARN_MS = 450;

/**
 * Sky Rex's bomb, lobbed so that (flying dry) it is exactly at `to` when its fuse runs out: an exact
 * ballistic arc, so it reads as a lob, not a shot.
 */
export function lobBomb(from: Pt, to: Pt, fuseMs: number): Ball {
  const t = fuseMs / 1000;
  const vx = (to.x - from.x) / t;
  const vy = (to.y - from.y) / t - 0.5 * CANNON.gravity * t;
  return { x: from.x, y: from.y, vx, vy, reflected: false, sunk: false, ageMs: 0, fuseMs };
}

/** Has the bomb's fuse run out (time to burst)? Never for a plain ball. */
export function bombDue(b: Ball): boolean {
  return b.fuseMs !== undefined && b.ageMs >= b.fuseMs;
}

/** Is the bomb lit up this frame? It blinks over its fuse's last stretch, quicker toward the end. */
export function bombWarning(b: Ball): boolean {
  if (b.fuseMs === undefined) return false;
  const left = b.fuseMs - b.ageMs;
  if (left > BOMB_WARN_MS || left < 0) return false;
  const period = left > BOMB_WARN_MS / 2 ? 120 : 60;
  return Math.floor(left / period) % 2 === 0;
}

/** The bomb's shards: `n` of them evenly round a circle (half a step off straight down), at `speed`, gone after `lifeMs`. */
export function burstBomb(b: Ball, n: number, speed: number, lifeMs: number): Ball[] {
  const out: Ball[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / 2;
    out.push({ x: b.x, y: b.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, reflected: false, sunk: false, ageMs: 0, size: SHARD_SIZE, maxAgeMs: lifeMs });
  }
  return out;
}

/** A shard's box side (px). */
export const SHARD_SIZE = 16;

/** How far (px) a ball fired at `speed` gets through water before it sinks. */
export function underwaterRange(speed: number): number {
  return Math.max(0, (speed - CANNON.sinkBelowSpeed) / CANNON.wetDrag);
}

/** What a ball leaves behind it: smoke in the air, bubbles underwater. */
export type TrailKind = "smoke" | "bubbles";

/**
 * Its trail now, or null. A sunk ball (a dud) and a bomb's shard leave none. A whipped ball leaves
 * bubbles underwater but no smoke in the air: the smoke marks a ball still coming at Arni.
 */
export function ballTrail(b: Ball, wet: boolean): TrailKind | null {
  if (b.sunk || b.dud || b.size !== undefined) return null;
  if (wet) return "bubbles";
  return b.reflected ? null : "smoke";
}

/** How often (ms) it puffs: smoke on a steady beat; bubbles thinner as the ball slows toward sinking. */
export function trailEveryMs(b: Ball, kind: TrailKind): number {
  if (kind === "smoke") return 70;
  const speed = Math.max(CANNON.sinkBelowSpeed, Math.hypot(b.vx, b.vy));
  return Math.round(Math.min(400, Math.max(40, (60 * 400) / speed)));
}
