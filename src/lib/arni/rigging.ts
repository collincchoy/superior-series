/**
 * Stage 1 of Rex's Airship, the rigging (Arni 2 preview only): while Arni climbs the airship's
 * rigging, Sky Rex hangs in the air above him, taunting and firing cannonballs down at him. He
 * cannot be hurt here; the stage ends when Arni reaches the deck (bossStages.ts, `endsOnReach`),
 * where Sky Rex fights as he always has. Pure: the clock of his lines and shots, where he
 * hangs, and when he has a shot. scenes/systems/Boss.ts drives it.
 *
 * Decisions: a ball every ~4 s at the first difficulty and ~3 s at the top (never under 2.6 s),
 * slower than the deck fight's, and none in the first 4 s; nothing is fired at a dying Arni; a
 * shot waits until Rex is above Arni and in range, so a ball is always something to dodge.
 */
import { TILE_SIZE } from "./constants.js";
import { plantainConfig } from "./plantain.js";
import { rampOf, tuningOf, type TuningInput } from "./bossTuning.js";

export interface RigConfig {
  /** The first line, the first ball (ms into the stage), then the beat of each. */
  firstTauntMs: number;
  tauntEveryMs: number;
  firstFireMs: number;
  fireEveryMs: number;
  /** A ball that has no shot waits this long and tries again. */
  retryMs: number;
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
    // slower than the deck's cannon (plantainConfig): a ball on the climb is a thing to dodge, not to beat
    ballSpeed: Math.round(plantainConfig(t).ballSpeed * 0.75),
    aboveGap: 4.5 * TILE_SIZE,
    minBottom: 3.2 * TILE_SIZE,
    sideMargin: 2 * TILE_SIZE,
    follow: 1.6,
    maxSpeed: 700,
    minDrop: 2 * TILE_SIZE,
    rangeX: 12 * TILE_SIZE,
  };
}

export interface RigState {
  /** Ms until the next line and the next ball. */
  taunt: number;
  fire: number;
}

export function rigStart(cfg: RigConfig): RigState {
  return { taunt: cfg.firstTauntMs, fire: cfg.firstFireMs };
}

export type RigEvent = "taunt" | "fire";
const NO_EVENTS: readonly RigEvent[] = [];

/**
 * The clock moves on `dtMs`. Nothing runs while Arni is down (his death spin is not a target and
 * his lines would be wasted). A ball that comes due with no shot (`aimable` false) tries again
 * after `retryMs`. A long frame fires at most one ball and one line.
 */
export function rigStep(s: RigState, cfg: RigConfig, dtMs: number, sense: { arniDown: boolean; aimable: boolean }): { state: RigState; events: readonly RigEvent[] } {
  if (sense.arniDown) return { state: s, events: NO_EVENTS };
  let events: RigEvent[] | null = null;
  let taunt = s.taunt - dtMs;
  let fire = s.fire - dtMs;
  if (taunt <= 0) {
    events = [...(events ?? []), "taunt"];
    taunt = cfg.tauntEveryMs;
  }
  if (fire <= 0) {
    if (sense.aimable) {
      events = [...(events ?? []), "fire"];
      fire = cfg.fireEveryMs;
    } else fire = cfg.retryMs;
  }
  return { state: { taunt, fire }, events: events ?? NO_EVENTS };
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
