/**
 * Stage 1 of Rex's Airship, the rigging (Arni 2 preview only): while Arni climbs the airship's
 * rigging, Sky Rex hangs in the air above him, taunting and firing spiked balls and bombs down at him
 * (never a plain cannonball: those can be whipped back). He cannot be hurt here, and says so; the stage ends when Arni reaches the deck (bossStages.ts, `endsOnReach`),
 * where Sky Rex fights as he always has. Pure: the clock of his lines and shots, where he
 * hangs, and when he has a shot. scenes/systems/Boss.ts drives it.
 *
 * Decisions: a ball every ~4 s at the first difficulty and ~3 s at the top (never under 2.6 s),
 * slower than the deck fight's, and none in the first 4 s; nothing is fired at a dying Arni; a
 * shot waits until Rex is above Arni and in range, so a ball is always something to dodge.
 */
import { TILE_SIZE } from "./constants.js";
import { plantainConfig } from "./plantain.js";
import { CALM_MS } from "./level/calmLint.js";
import { rampOf, tuningOf, type TuningInput } from "./bossTuning.js";

export interface RigConfig {
  /** The first line, the first ball (ms into the stage), then the beat of each. */
  firstTauntMs: number;
  tauntEveryMs: number;
  firstFireMs: number;
  fireEveryMs: number;
  /** A ball that has no shot waits this long and tries again. */
  retryMs: number;
  /** From the warning to the shot. */
  aimMs: number;
  /** Muzzle speed of his balls (px/s). */
  ballSpeed: number;
  /** How far above Arni's head his feet hang (px), and the highest his feet may go (px from the top of the level). */
  aboveGap: number;
  minBottom: number;
  /** He keeps this far from the level's sides (px). */
  sideMargin: number;
  /** How fast he follows Arni (per second: the share of the gap closed). */
  follow: number;
  /** ...and never faster than this (px/s), so a long way never snaps him across the screen. */
  maxSpeed: number;
  /** A shot must come from at least this far above Arni (px) and no further sideways than `rangeX`. */
  minDrop: number;
  rangeX: number;
  /** A spread's side balls land this far either side of Arni (px). */
  spreadGap: number;
  /** A bomb's fuse (ms), how far above Arni's head it bursts (px), and its shards: how many, how fast (px/s), how long they last (ms). */
  bombFuseMs: number;
  bombAbove: number;
  pellets: number;
  pelletSpeed: number;
  pelletLifeMs: number;
}

/** Rigging Rex for a level of the given difficulty (1–15) and hard flag. */
export function rigConfig(tuning: TuningInput): RigConfig {
  const t = tuningOf(tuning);
  const d = rampOf(t);
  return {
    firstTauntMs: 2500,
    tauntEveryMs: 6500,
    firstFireMs: 4000,
    fireEveryMs: Math.round(Math.max(2600, 4400 - 160 * d)),
    retryMs: 400,
    aimMs: 600,
    // slower than the deck's cannon (plantainConfig): a ball on the climb is a thing to dodge, not to beat
    ballSpeed: Math.round(plantainConfig(t).ballSpeed * 0.75),
    aboveGap: 4.5 * TILE_SIZE,
    minBottom: 3.2 * TILE_SIZE,
    sideMargin: 2 * TILE_SIZE,
    follow: 1.6,
    maxSpeed: 700,
    minDrop: 2 * TILE_SIZE,
    rangeX: 12 * TILE_SIZE,
    spreadGap: 2.6 * TILE_SIZE,
    bombFuseMs: Math.round(Math.max(1100, 1450 - 25 * d)),
    bombAbove: 1.5 * TILE_SIZE,
    pellets: 6,
    pelletSpeed: 240,
    pelletLifeMs: 620,
  };
}

/**
 * What kind of shot comes next. Decision: they take turns, so the climb never settles into one dodge:
 * a single spiked ball, then a spread of three (stand in a gap), then a bomb with a fuse that bursts into
 * shards just above Arni (get clear of it).
 */
export type RigShot = "ball" | "spread" | "bomb";
export const RIG_SHOTS: readonly RigShot[] = ["ball", "spread", "bomb"];

export interface RigState {
  /** Ms until the next line and the next ball. */
  taunt: number;
  fire: number;
  /** The warning for the coming ball has been given. */
  aimed: boolean;
  /** Shots fired so far, and the one being aimed (or last fired, just after a "fire"). */
  shots: number;
  shot: RigShot;
}

export function rigStart(cfg: RigConfig): RigState {
  return { taunt: cfg.firstTauntMs, fire: cfg.firstFireMs, aimed: false, shots: 0, shot: RIG_SHOTS[0] };
}

/** A spread's three landing points: one at Arni, one either side. */
export function spreadTargets(to: { x: number; y: number }, cfg: RigConfig): { x: number; y: number }[] {
  return [
    { x: to.x - cfg.spreadGap, y: to.y },
    { x: to.x, y: to.y },
    { x: to.x + cfg.spreadGap, y: to.y },
  ];
}

/**
 * Rex's pod (the little propeller tub he flies in over the rigging): its art is `REX_POD.width` x
 * `height`, faces left like him, and hangs with its rim `rimAboveFeet` above his feet (so it hides
 * his legs). The cannon's muzzle is `muzzle` from his feet (facing left; mirrored facing right).
 */
export const REX_POD = {
  width: 168,
  height: 104,
  rimAboveFeet: 46,
  muzzle: { dx: -74, dy: 42 },
  /** The propeller under the hull: its art size and how far below his feet its middle is. */
  prop: { width: 120, height: 24, belowFeet: 64 },
} as const;

/** Where a ball leaves the pod's cannon. */
export function podMuzzle(feet: { x: number; bottom: number }, facing: 1 | -1): { x: number; y: number } {
  return { x: feet.x - facing * REX_POD.muzzle.dx, y: feet.bottom + REX_POD.muzzle.dy };
}

/** The prompt over Arni as the climb begins, and how far up he must get before it goes (px). */
export const CLIMB_PROMPT = "Climb! ⬆";
export const CLIMB_LEARNED_PX = 4 * TILE_SIZE;

/** Still time to tell Arni to climb? `startBottom`, `bottom`: his feet as the climb began, and now (px, down is positive). */
export function climbPromptDue(startBottom: number, bottom: number): boolean {
  return startBottom - bottom < CLIMB_LEARNED_PX;
}

/**
 * Arni has just respawned (or restarted the stage): Rex's next ball is not fired until `CALM_MS` after it,
 * so a kid who pauses at the checkpoint is not shot. The warning comes `aimMs` ahead, so the clock is set to
 * `CALM_MS - aimMs`; a ball due later than that stays where it was. Changes `s` in place.
 */
export function rigRespawn(s: RigState, cfg: RigConfig): void {
  s.aimed = false;
  s.fire = Math.max(s.fire, CALM_MS - cfg.aimMs);
}

export type RigEvent = "taunt" | "aim" | "fire";
// Shared results, so a frame allocates nothing (never mutate these).
const NONE: readonly RigEvent[] = [];
const TAUNT: readonly RigEvent[] = ["taunt"];
const AIM: readonly RigEvent[] = ["aim"];
const FIRE: readonly RigEvent[] = ["fire"];
const TAUNT_AIM: readonly RigEvent[] = ["taunt", "aim"];
const TAUNT_FIRE: readonly RigEvent[] = ["taunt", "fire"];

/**
 * The clock moves on `dtMs` (it changes `s` in place and returns shared event lists: no allocation).
 * Nothing runs while Arni is down (his death spin is not a target and his lines would be wasted).
 * A ball comes in two steps, `aimMs` apart: "aim" (the warning: he raises the cannon and says so),
 * then "fire". A ball that comes due with no shot (`aimable` false) tries again after `retryMs`.
 * A long frame gives at most one line and one step of a ball.
 */
export function rigStep(s: RigState, cfg: RigConfig, dtMs: number, sense: { arniDown: boolean; aimable: boolean }): readonly RigEvent[] {
  if (sense.arniDown) return NONE;
  s.taunt -= dtMs;
  s.fire -= dtMs;
  let taunt = false;
  let step: "aim" | "fire" | null = null;
  if (s.taunt <= 0) {
    taunt = true;
    s.taunt = cfg.tauntEveryMs;
  }
  if (s.fire <= 0) {
    if (!sense.aimable) {
      s.aimed = false;
      s.fire = cfg.retryMs;
    } else if (!s.aimed) {
      s.aimed = true;
      s.fire = cfg.aimMs;
      s.shot = RIG_SHOTS[s.shots % RIG_SHOTS.length];
      step = "aim";
    } else {
      s.aimed = false;
      s.fire = cfg.fireEveryMs;
      s.shots += 1;
      step = "fire";
    }
  }
  if (taunt) return step === "aim" ? TAUNT_AIM : step === "fire" ? TAUNT_FIRE : TAUNT;
  return step === "aim" ? AIM : step === "fire" ? FIRE : NONE;
}

/** Where Rex hangs `dtMs` on: his feet over Arni's head, eased, kept in the level and in view. Fills `out` (pass one to allocate nothing). */
export function rigPerch(
  cur: { x: number; bottom: number },
  arni: { x: number; top: number },
  cfg: RigConfig,
  dtMs: number,
  worldWidth: number,
  out: { x: number; bottom: number } = { x: 0, bottom: 0 },
  /** The highest his feet may be (px from the top of the level): the scene passes the top of the camera's view plus his height, so he is never above the screen. */
  minBottom: number = cfg.minBottom,
): { x: number; bottom: number } {
  const k = Math.min(1, (cfg.follow * dtMs) / 1000);
  const wantX = Math.max(cfg.sideMargin, Math.min(worldWidth - cfg.sideMargin, arni.x));
  const wantBottom = Math.max(minBottom, arni.top - cfg.aboveGap);
  const room = (cfg.maxSpeed * dtMs) / 1000;
  const step = (from: number, to: number): number => from + Math.max(-room, Math.min(room, (to - from) * k));
  out.x = step(cur.x, wantX);
  out.bottom = step(cur.bottom, wantBottom);
  return out;
}

/** Is there a shot from Rex's feet at Arni's feet: from above and in range? */
export function canAimFrom(rex: { x: number; bottom: number }, arni: { x: number; bottom: number }, cfg: RigConfig): boolean {
  return arni.bottom - rex.bottom >= cfg.minDrop && Math.abs(arni.x - rex.x) <= cfg.rangeX;
}
