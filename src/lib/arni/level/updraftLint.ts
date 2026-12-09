/**
 * Updraft lint (Arni 2 preview only): does an updraft column really lift Arni
 * up to the ledge it serves? Reachability only models an updraft as "carries
 * him to the top", so this runs the real player step, wind and gust code: Arni
 * stands at the bottom of a column and the gust starts; the wind lets go once
 * his middle passes the top of the column, and he coasts the rest of the way.
 */
import { TILE_SIZE as T } from "../constants.js";
import { emptyInput } from "../input.js";
import { bodyFor, initialPlayer, stepPlayer } from "../player.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";
import { gustStrength, windAt, windZones } from "../wind.js";

const STEP_MS = 16;
const RUN_MS = 6000;

/**
 * The highest Arni's feet get (px; smaller is higher) in column `tx`, starting
 * on the ground at `startFeetY` when the gust clock reads `phaseMs`, with or
 * without a jump at the start. Only the lift is simulated (the column is
 * assumed open above and around him).
 */
export function updraftApexFeet(level: Level, tx: number, startFeetY: number, phaseMs: number, jump: boolean): number {
  const body = bodyFor("stand");
  const cx = (tx + 0.5) * T;
  let s = initialPlayer();
  let feet = startFeetY;
  let vy = 0;
  let grounded = true;
  let best = feet;
  for (let t = 0; t < RUN_MS; t += STEP_MS) {
    const rect = { left: cx - body.width / 2, right: cx + body.width / 2, top: feet - body.height, bottom: feet };
    const w = windAt(level, rect);
    const k = gustStrength(phaseMs + t);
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
  }
  return best;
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
    let best: (UpdraftSign & { run: number }) | null = null;
    for (const s of sides) {
      const ty = [top - 1, top].filter((y) => standable(s.tx, y))[0];
      if (ty === undefined) continue;
      let run = 0;
      while (standable(s.tx + s.dir * (run + 1), ty)) run++;
      if (!best || run > best.run) best = { tx: s.tx, ty, dir: s.dir, run };
    }
    if (best) out.push({ tx: best.tx, ty: best.ty, dir: best.dir });
  }
  return out;
}
