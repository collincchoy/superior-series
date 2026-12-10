/**
 * Updraft lint (Arni 2 preview only): does an updraft column really lift Arni
 * up to the ledge it serves? Reachability only models an updraft as "carries
 * him to the top", so this runs the real player step, wind and gust code: Arni
 * stands at the bottom of a column and the gust starts; the wind lets go once
 * his middle passes the top of the column, and he coasts the rest of the way.
 */
import { TILE_SIZE as T } from "../constants.js";
import { emptyInput } from "../input.js";
import { rectHitsSolid } from "./collision.js";
import { bodyFor, initialPlayer, stepPlayer } from "../player.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";
import { gustStrength, pushStrength, WIND, windAt, windZones } from "../wind.js";

const STEP_MS = 16;
const RUN_MS = 6000;

interface LiftRun {
  /** The highest his feet got (px; smaller is higher). */
  best: number;
  /** When his feet first rose above `goalFeetY` (ms), or Infinity. */
  reachedMs: number;
}

/** The real player step, wind and gust code, run from a standstill at the foot of column `tx`. */
function liftRun(level: Level, tx: number, startFeetY: number, goalFeetY: number, phaseMs: number, jump: boolean, steady: boolean): LiftRun {
  const body = bodyFor("stand");
  const cx = (tx + 0.5) * T;
  let s = initialPlayer();
  let feet = startFeetY;
  let vy = 0;
  let grounded = true;
  let best = feet;
  let reachedMs = Infinity;
  for (let t = 0; t < RUN_MS; t += STEP_MS) {
    const rect = { left: cx - body.width / 2, right: cx + body.width / 2, top: feet - body.height, bottom: feet };
    const w = windAt(level, rect);
    const k = w ? pushStrength(w.y < 0 ? "up" : "right", gustStrength(phaseMs + t), steady) : 0;
    const wind = w && k > 0 ? { x: w.x * k, y: w.y * k } : undefined;
    const input = { ...emptyInput(), jump: jump && t === 0 };
    const out = stepPlayer(s, input, { grounded, canStand: true, vx: 0, vy, wind }, STEP_MS);
    s = out.state;
    vy = s.vy;
    grounded = s.grounded;
    feet += (vy * STEP_MS) / 1000;
    if (feet >= startFeetY) {
      feet = startFeetY;
      vy = 0;
      grounded = true;
    }
    best = Math.min(best, feet);
    if (reachedMs === Infinity && feet <= goalFeetY) reachedMs = t + STEP_MS;
  }
  return { best, reachedMs };
}

/**
 * The highest Arni's feet get (px; smaller is higher) in column `tx`, starting
 * on the ground at `startFeetY` when the gust clock reads `phaseMs`, with or
 * without a jump at the start. Only the lift is simulated (the column is
 * assumed open above and around him).
 */
export function updraftApexFeet(level: Level, tx: number, startFeetY: number, phaseMs: number, jump: boolean): number {
  return liftRun(level, tx, startFeetY, -Infinity, phaseMs, jump, false).best;
}

/**
 * The longest Arni can take (ms) to get his feet above the top of the zone,
 * standing at its foot and starting at the worst moment: every phase of the
 * gust clock (every 100 ms), with or without a jump, in either column of the
 * zone's edge. Arriving late in a gust he is lifted part way and falls back in
 * the lull, so a gusting chimney costs most of a cycle. `steady`: the updraft
 * never lets up (a chase's steadyUpdrafts). Infinity if he never gets there.
 */
export function worstUpdraftEscapeMs(level: Level, z: { left: number; right: number; top: number; bottom: number }, steady: boolean): number {
  const cols = [z.left / T, z.right / T - 1];
  const foot = z.bottom;
  const goal = z.top;
  let worst = 0;
  for (const tx of cols)
    for (let phase = 0; phase < WIND.onMs + WIND.offMs; phase += 100)
      for (const jump of [false, true]) worst = Math.max(worst, liftRun(level, tx, foot, goal, phase, jump, steady).reachedMs);
  return worst;
}

/**
 * Updrafts that don't lift Arni onto the ledge beside their top. A ledge
 * "serves" a column if it is a standable cell beside the zone (either side)
 * within a row of the column's top. Every gust starting while he stands at the
 * bottom must lift his feet above that tile's top, with or without a jump,
 * for the first `windowMs` of the gust cycle's start phases.
 */
export function updraftProblems(level: Level, windowMs = 400): string[] {
  const out: string[] = [];
  for (const z of windZones(level)) {
    if (z.dir !== "up") continue;
    const top = z.top / T;
    const bottom = z.bottom / T - 1;
    const standable = (tx: number, ty: number): boolean => {
      if (tx < 0 || tx >= level.width || ty < 0 || ty + 1 >= level.height) return false;
      const here = level.tiles[ty][tx];
      if (here !== null && TILE_PROPS[here].solid) return false;
      const below = level.tiles[ty + 1][tx];
      return below !== null && TILE_PROPS[below].standable;
    };
    const sides = [
      { nx: z.left / T - 1, col: z.left / T },
      { nx: z.right / T, col: z.right / T - 1 },
    ];
    const ledges = sides.map((s) => ({ ...s, ty: [top - 1, top].filter((ty) => standable(s.nx, ty))[0] })).filter((l) => l.ty !== undefined);
    if (!ledges.length) {
      out.push(`the updraft at columns ${z.left / T}-${z.right / T - 1}, rows ${top}-${bottom}, has no ledge beside its top`);
      continue;
    }
    const best = ledges.map((l) => {
      let worst = Infinity;
      for (let phase = 0; phase <= windowMs; phase += 100)
        for (const jump of [false, true]) worst = Math.min(worst, (l.ty + 1) * T - updraftApexFeet(level, l.col, (bottom + 1) * T, phase, jump));
      return worst;
    });
    if (Math.max(...best) < 0) out.push(`the updraft at columns ${z.left / T}-${z.right / T - 1}, rows ${top}-${bottom}, stops ${Math.round(-Math.max(...best))} px short of the ledge beside its top`);
  }
  return out;
}

export interface UpdraftSign {
  /** The ledge cell the sign stands on (beside the column's top). */
  tx: number;
  ty: number;
  /** Which way its arrow points: away from the column, onto the ledge (-1 left, 1 right). */
  dir: -1 | 1;
}

/**
 * Where to put an arrow sign for each updraft: on the ledge beside its top, on
 * the side with more floor to walk onto (the left on a tie), pointing away
 * from the column. Zones with no ledge beside the top get none.
 */
export function updraftSigns(level: Level): UpdraftSign[] {
  const out: UpdraftSign[] = [];
  const standable = (tx: number, ty: number): boolean => {
    if (tx < 0 || tx >= level.width || ty < 0 || ty + 1 >= level.height) return false;
    const here = level.tiles[ty][tx];
    if (here !== null && TILE_PROPS[here].solid) return false;
    const below = level.tiles[ty + 1][tx];
    return below !== null && TILE_PROPS[below].standable;
  };
  for (const z of windZones(level)) {
    if (z.dir !== "up") continue;
    const top = z.top / T;
    const sides = [
      { tx: z.left / T - 1, dir: -1 as const },
      { tx: z.right / T, dir: 1 as const },
    ];
    // Ledges on both sides get a sign each.
    for (const s of sides) {
      const ty = [top - 1, top].filter((y) => standable(s.tx, y))[0];
      if (ty === undefined) continue;
      if (standable(s.tx + s.dir, ty)) out.push({ tx: s.tx, ty, dir: s.dir });
    }
  }
  return out;
}

/** One run through a chimney with real player, wind and tile code: see `chimneyExitMs`. */
interface ExitRun {
  /** When he first stood on something with his feet at or above the zone's top (ms), or Infinity. */
  exitMs: number;
  /** Where he ended up standing (tile column), or -1. */
  col: number;
}

function exitRun(level: Level, z: { left: number; right: number; top: number; bottom: number }, phaseMs: number, jump: boolean, hold: -1 | 1, steady: boolean): ExitRun {
  const body = bodyFor("stand");
  const half = body.width / 2;
  const standable = (tx: number, ty: number): { oneWay: boolean } | null => {
    if (tx < 0 || tx >= level.width || ty < 0 || ty >= level.height) return null;
    const k = level.tiles[ty][tx];
    return k !== null && TILE_PROPS[k].standable ? { oneWay: TILE_PROPS[k].oneWay } : null;
  };
  const solidHit = (left: number, top: number, right: number, bottom: number): boolean => rectHitsSolid(level, left, top, right, bottom);
  // starts on the foot's floor, in the column of the zone's edge nearest the hold direction's far side
  let x = hold === 1 ? z.left + half + 2 : z.right - half - 2;
  let feet = z.bottom;
  let s = initialPlayer();
  let vy = 0;
  let grounded = true;
  for (let t = 0; t < RUN_MS; t += STEP_MS) {
    const rect = { left: x - half, right: x + half, top: feet - body.height, bottom: feet };
    const w = windAt(level, rect);
    const k = w ? pushStrength(w.y < 0 ? "up" : "right", gustStrength(phaseMs + t), steady) : 0;
    const wind = w && k > 0 ? { x: w.x * k, y: w.y * k } : undefined;
    const input = { ...emptyInput(), jump: jump && t === 0, right: hold === 1, left: hold === -1 };
    const out = stepPlayer(s, input, { grounded, canStand: true, vx: s.vx, vy, wind }, STEP_MS);
    s = out.state;
    vy = s.vy;
    const dx = (s.vx * STEP_MS) / 1000;
    if (!solidHit(x + dx - half, feet - body.height, x + dx + half, feet - 1)) x += dx;
    else s = { ...s, vx: 0 };
    const prevFeet = feet;
    feet += (vy * STEP_MS) / 1000;
    grounded = false;
    if (vy < 0 && solidHit(x - half, feet - body.height, x + half, prevFeet - body.height + 1)) {
      feet = prevFeet;
      vy = 0;
      s = { ...s, vy: 0 };
    }
    if (vy >= 0) {
      const row = Math.floor(feet / T);
      for (let ty = Math.floor(prevFeet / T); ty <= row; ty++) {
        const top = ty * T;
        if (top < prevFeet - 1 || top > feet + 0.001) continue;
        const here = [Math.floor((x - half + 1) / T), Math.floor((x + half - 1) / T)].some((tx) => standable(tx, ty) !== null);
        if (here) {
          feet = top;
          vy = 0;
          s = { ...s, vy: 0 };
          grounded = true;
          break;
        }
      }
    }
    if (grounded && t > 200 && feet <= z.top + 1) return { exitMs: t + STEP_MS, col: Math.floor(x / T) };
  }
  return { exitMs: Infinity, col: -1 };
}

/**
 * The longest a kid takes (ms) to get out of an updraft onto the ledge beside its top by pushing toward
 * it from the foot, over every gust phase (every 100 ms) with or without a jump at the start: the real
 * player, wind and tile code, with the tiles beside the zone solid or not as the level has them. Infinity if
 * some start never gets him onto a ledge (an open side lets him drift out and fall, or he bobs forever).
 * `hold` is the way he pushes (1 right).
 */
export function chimneyExitMs(level: Level, z: { left: number; right: number; top: number; bottom: number }, steady: boolean, hold: -1 | 1 = 1): number {
  let worst = 0;
  for (let phase = 0; phase < WIND.onMs + WIND.offMs; phase += 100)
    for (const jump of [false, true]) worst = Math.max(worst, exitRun(level, z, phase, jump, hold, steady).exitMs);
  return worst;
}

/**
 * What a chase must charge for a chimney: the longer of the lift itself (`worstUpdraftEscapeMs`) and the
 * real way out, pushing toward the ledge beside its top (`chimneyExitMs`, the better of the two sides). A
 * chimney with no wall to push against lets a kid drift out and fall: Infinity.
 */
export function worstChimneyMs(level: Level, z: { left: number; right: number; top: number; bottom: number }, steady: boolean): number {
  return Math.max(worstUpdraftEscapeMs(level, z, steady), Math.min(chimneyExitMs(level, z, steady, 1), chimneyExitMs(level, z, steady, -1)));
}
