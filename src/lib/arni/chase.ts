import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import type { Level } from "./level/parseLevel.js";
import { TUNING } from "./tuning.js";
import { worstChimneyMs } from "./level/updraftLint.js";
import { windZones } from "./wind.js";

/**
 * A scrolling chase (Arni 2 preview only): something comes from the left
 * and Arni must keep ahead of it. World 3's avalanche in Avalanche Pass;
 * Sky's airship chase reuses it with its own look. The front only moves
 * forward. If it catches Arni he loses a heart and goes back to the last
 * checkpoint, and the chase starts over a little behind him.
 */
export interface ChaseDef {
  /** How fast the front comes (px/s). Slower than Arni runs: chaseProblems checks. */
  speed: number;
  /** A moment to get going, at the start and after every restart. */
  startDelayMs: number;
  /** How far behind Arni it starts (px). */
  startGapPx: number;
  /** It never falls further behind than this, so it's always on his heels. */
  maxGapPx: number;
  /** The column where it stops: the safe ground before the goal. */
  stopCol: number;
  /** Updrafts blow without a lull in this chase, so an escape up one never waits for a gust. */
  steadyUpdrafts?: boolean;
}

export const CHASE = {
  /** The camera keeps the front just inside the left edge of the screen. */
  cameraBehindPx: 120,
  /** A fair chase is at most this fraction of Arni's run speed. */
  maxSpeedFraction: 0.8,
  /** The chase waits for Arni to move this far (px, either way) before it starts. */
  moveThresholdPx: 8,
  /** ...but starts anyway after this long, so it can't wait forever (ms). */
  maxWaitMs: 6000,
  /** The rumble and spray begin when the front is this far off the left edge of the view (px). */
  warnRangePx: 900,
} as const;

export interface ChaseState {
  /** Where the front is (px); it only moves right. */
  front: number;
  /** Time since it got going (after Arni's first move). */
  ms: number;
  /** Still waiting for Arni to move (at the start and after every respawn). */
  waiting: boolean;
  /** How long it has waited (ms), for the cap. */
  waitMs: number;
  /** Where Arni stood when the wait began (px). */
  originX: number;
  originY: number;
  /** True for the one step in which the wait ended: show the "RUN!" cue. */
  started: boolean;
}

export function startChase(def: ChaseDef, arniX: number, arniY = 0): ChaseState {
  // Past the stop column the storm is over: a respawn on the safe deck must not put the front on it.
  return { front: Math.min(arniX - def.startGapPx, def.stopCol * TILE_SIZE), ms: 0, waiting: true, waitMs: 0, originX: arniX, originY: arniY, started: false };
}

/** After a respawn, it starts over behind wherever Arni comes back, and waits for him to move again. */
export function restartChase(def: ChaseDef, arniX: number, arniY = 0): ChaseState {
  return startChase(def, arniX, arniY);
}

/**
 * How loud the warning is (0..1) while the front is off the left edge of the
 * view: 0 once it's on screen, has stopped (at `stopX`) or is too far to hear, growing as it nears.
 */
export function chaseWarning(front: number, cameraLeft: number, stopX = Infinity): number {
  if (front >= stopX) return 0;
  const dist = cameraLeft - front;
  if (dist <= 0 || dist >= CHASE.warnRangePx) return 0;
  return 1 - dist / CHASE.warnRangePx;
}

export function stepChase(s: ChaseState, def: ChaseDef, dtMs: number, arniX: number, arniY: number = s.originY): ChaseState {
  if (s.waiting) {
    const waitMs = s.waitMs + dtMs;
    const moved = Math.abs(arniX - s.originX) >= CHASE.moveThresholdPx || Math.abs(arniY - s.originY) >= CHASE.moveThresholdPx;
    if (moved || waitMs >= CHASE.maxWaitMs) return { ...s, waiting: false, waitMs, ms: 0, started: true };
    return { ...s, waitMs, started: false };
  }
  if (s.started) s = { ...s, started: false };
  const ms = s.ms + dtMs;
  const stop = def.stopCol * TILE_SIZE;
  if (ms < def.startDelayMs) return { ...s, ms };
  let front = s.front + (def.speed * dtMs) / 1000;
  front = Math.max(front, arniX - def.maxGapPx);
  return { ...s, ms, front: Math.min(stop, Math.max(s.front, front)) };
}

/** Caught: Arni's back edge is behind the front. */
export function caughtByChase(s: ChaseState, arni: Rect): boolean {
  return arni.left < s.front;
}

/** The leftmost the camera may scroll (px): no looking back into the snow. */
export function chaseCameraLeft(front: number): number {
  return Math.max(0, front - CHASE.cameraBehindPx);
}

/** Room to spare (px) between the chase and Arni when he steps off the top of a chimney. */
export const ESCAPE_MARGIN_PX = 128;
/** Time a kid may lose on the way to a chimney's foot (foes, a missed jump) and still get up it (ms). */
export const APPROACH_LOSS_MS = 1500;

/**
 * Updrafts the front would reach before Arni is up them. The chase never lets
 * the gap grow past `maxGapPx`, so that is the most lead he can have; the rule:
 * `speed x (worst escape + APPROACH_LOSS_MS) + ESCAPE_MARGIN_PX` must fit in it.
 * The worst escape is simulated (updraftLint.ts) over every gust phase, with
 * and without a jump; a chase with `steadyUpdrafts` blows its updrafts without a lull.
 */
export function chaseUpdraftProblems(level: Level, def: ChaseDef, steady: boolean = def.steadyUpdrafts === true): string[] {
  const out: string[] = [];
  for (const z of windZones(level)) {
    if (z.dir !== "up" || z.left / TILE_SIZE >= def.stopCol) continue;
    const tiles = (z.bottom - z.top) / TILE_SIZE;
    const worst = worstChimneyMs(level, z, steady);
    const needed = (def.speed * (worst + APPROACH_LOSS_MS)) / 1000 + ESCAPE_MARGIN_PX;
    if (needed > def.maxGapPx) out.push(`the updraft at column ${z.left / TILE_SIZE} (${tiles} rows) takes up to ${Math.round(worst)} ms; with ${APPROACH_LOSS_MS} ms lost on the way it needs ${Math.round(needed)} px of lead, the chase leaves at most ${def.maxGapPx}`);
  }
  return out;
}

/** Why a chase level isn't fair (empty = fine). */
export function chaseProblems(level: Level, def: ChaseDef): string[] {
  const out: string[] = [];
  const startX = level.playerStart.tx;
  if (def.speed > TUNING.runSpeed * CHASE.maxSpeedFraction) out.push(`the chase is too fast (${def.speed} px/s)`);

  for (const s of level.spawns)
    if ((s.kind === "egg" || s.kind === "coin" || s.kind === "key") && s.tx < startX) out.push(`a ${s.kind} behind the start at ${s.tx},${s.ty}`);
  for (const at of Object.keys(level.amberContents)) {
    const tx = Number(at.split(",")[0]);
    if (tx < startX) out.push(`an amber behind the start at ${at}`);
  }

  // Keys must come before their doors: Arni can't run back for one.
  const keys = level.spawns.filter((s) => s.kind === "key").map((s) => s.tx).sort((a, b) => a - b);
  const doorCols: number[] = [];
  level.tiles.forEach((row) => row.forEach((k, tx) => k === "lockedDoor" && doorCols.indexOf(tx) < 0 && doorCols.push(tx)));
  doorCols.sort((a, b) => a - b);
  doorCols.forEach((x, i) => {
    if (keys.filter((k) => k < x).length < i + 1) out.push(`no key in front of the locked door at column ${x}`);
  });

  for (const n of level.spawns.filter((s) => s.kind === "nest"))
    if (def.stopCol >= n.tx - 1) out.push(`the chase must stop before the goal nest (column ${n.tx})`);
  return out;
}

/**
 * The intro at the start of a chase level: before Arni can move, the wall
 * surges in at the left edge of the view so the player sees what's behind
 * them, then slides back off and the chase begins. Times in ms.
 */
export const CHASE_INTRO = {
  /** Once the level's title banner has gone (it fades out by 2.4 s). */
  surgeAtMs: 2200,
  /** How long the wall takes to surge in. */
  inMs: 700,
  /** When it starts sliding back off. */
  outAtMs: 4400,
  outMs: 650,
  doneMs: 5050,
  /** How far past the left edge of the view it comes (px). */
  peekPx: 340,
  /** Where it waits off screen (px past the left edge, so negative). */
  offPx: -120,
  /** The words come up as it arrives. */
  textAtMs: 2600,
  /** A press skips it, but not before this (a key held from the menu mustn't eat it). */
  skipAfterMs: 400,
  /** At its nearest the front stops this far behind Arni (px): it looms, it doesn't swallow him. */
  gapPx: 200,
} as const;

export interface ChaseIntroState {
  ms: number;
  done: boolean;
  /** A key was down when the skip delay passed: it must be let go before a press counts. */
  held: boolean;
}

export const newChaseIntro = (): ChaseIntroState => ({ ms: 0, done: false, held: true });

export function chaseIntroStep(s: ChaseIntroState, dtMs: number, pressed: boolean): ChaseIntroState {
  if (s.done) return s;
  const ms = s.ms + dtMs;
  const canSkip = ms >= CHASE_INTRO.skipAfterMs;
  const held = canSkip ? s.held && pressed : true;
  const skip = canSkip && pressed && !s.held;
  return { ms, done: skip || ms >= CHASE_INTRO.doneMs, held };
}

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t: number): number => t * t;

/** Where the wall's front is during the intro (px past the left edge of the view). */
export function chaseIntroPeek(ms: number): number {
  const I = CHASE_INTRO;
  const span = I.peekPx - I.offPx;
  if (ms <= I.surgeAtMs) return I.offPx;
  if (ms < I.surgeAtMs + I.inMs) return I.offPx + span * easeOut((ms - I.surgeAtMs) / I.inMs);
  if (ms < I.outAtMs) return I.peekPx + Math.sin((ms - I.surgeAtMs - I.inMs) / 220) * 18;
  if (ms < I.outAtMs + I.outMs) return I.peekPx - span * easeIn((ms - I.outAtMs) / I.outMs);
  return I.offPx;
}

/**
 * One frame of the intro: the front's world x and where the camera looks.
 * The front comes to `gapPx` behind Arni; if that's not `peekPx` into the
 * view (Arni starts near the left of the map), the camera pans back to show it
 * and returns as it slides away. `baseScroll`: the camera's own left edge.
 */
export function chaseIntroFrame(ms: number, arniX: number, baseScroll: number): { front: number; scrollX: number; seen: boolean } {
  const I = CHASE_INTRO;
  const peek = chaseIntroPeek(ms);
  const k = Math.max(0, Math.min(1, (peek - I.offPx) / (I.peekPx - I.offPx)));
  const nearest = arniX - I.gapPx;
  const shift = Math.max(0, baseScroll - (nearest - I.peekPx));
  const scrollX = baseScroll - shift * k;
  return { front: Math.min(nearest, scrollX + peek), scrollX, seen: peek > -60 };
}

/** What the intro says. */
export function chaseIntroLines(stormy: boolean): { title: string; sub: string } {
  return stormy ? { title: "A storm is coming!", sub: "Outrun it to the airship!" } : { title: "Avalanche!", sub: "Keep running, don't let the snow catch you!" };
}

/** How loud the chase's low background rumble is (0..1): faint while it's far behind, fullest with the wall on screen. */
export function chaseAmbience(o: { moving: boolean; warn: number; onScreen: boolean; stopped: boolean }): number {
  if (o.stopped || (!o.moving && o.warn <= 0)) return 0;
  if (o.onScreen) return 1;
  return 0.25 + 0.75 * o.warn;
}
