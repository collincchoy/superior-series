/**
 * Lift safety lint (Arni 2, Milestone 7.6): a lift is a vertical moving slab (`V`, platforms.ts) that
 * rises `PLATFORM.rangeTiles` from where it is placed and back. A level with lifts must not let one
 * crush Arni or strand him. Pure checks over a parsed level, on the tile grid like reachability.ts:
 *
 *  - `crush`: the slab's path (its 2 columns, from its top position down to where it rests) and the
 *    air a standing Arni needs above its top position hold no solid tile, so it can't squeeze him
 *    against a ceiling or carry him into a wall. (The slab itself is one-way: it never pushes from
 *    the side.)
 *  - `noBoarding`: a ledge beside its resting position (at most one tile of gap), level with it or up
 *    to a jump below it, so he can get on.
 *  - `noExit`: a ledge beside its top position (at most one tile of gap), level with it or up to a jump
 *    (`jumpReach().rise`) above it, with room to stand, so a ride up always ends somewhere. Together
 *    with the boarding ledge, a lift that leaves while he stands on a ledge only ever returns (it
 *    cycles for ever), and a ledge he came to by lift can be left by lift.
 *
 * Lifts that stack into a chain (the Ram Halls' shaft; neighbours within `CHAIN_REACH_TILES` sideways) board and
 * exit through each other instead of through a ledge, and each pair is checked. Vertical slabs have no
 * phase (scenes/systems/Platforms.ts), so every lift moves in lockstep and a pair's gap never changes:
 *  - a gap more than a plain jump (which ignores the lift's speed) clears with `HOP_MARGIN_PX` to land is no way
 *    on or off: without a ledge beside it, the lift is `noBoarding` / `noExit`.
 *  - `headroom`: the room between the lower lift's top and the upper one's underside is less than a standing Arni,
 *    so he'd bump his head going up between them.
 */
import { TILE_SIZE } from "../constants.js";
import { PLATFORM } from "../platforms.js";
import { TUNING } from "../tuning.js";
import { bodyFor } from "../player.js";
import { jumpReach } from "./reachability.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";

export type LiftWhy = "crush" | "noBoarding" | "noExit" | "headroom";

export interface LiftProblem {
  /** The lift's spawn cell (its resting position: the bottom of its path). */
  tx: number;
  ty: number;
  why: LiftWhy;
}

/** Pixels of apex a hop between lifts needs beyond the gap, so it isn't a pixel-perfect jump. */
export const HOP_MARGIN_PX = 40;
/** Lifts this far apart sideways (tiles, left edge to left edge) can chain. */
export const CHAIN_REACH_TILES = 4;

/** How high a plain jump rises (px): TUNING's jump speed and rising gravity, stepped at 60 Hz. */
export function plainJumpApexPx(): number {
  const step = 1 / 60;
  let vy = TUNING.jumpVelocity;
  let y = 0;
  for (let i = 0; i < 600 && vy > 0; i++) {
    vy -= TUNING.gravity * step;
    y += Math.max(vy, 0) * step;
  }
  return y;
}

/** Rows a standing Arni fills (a tile is 64 px, he is 78 px tall: 2). */
const HEAD_TILES = Math.ceil(bodyFor("stand").height / TILE_SIZE);

const isSolid = (level: Level, tx: number, ty: number): boolean => {
  const k = level.tiles[ty]?.[tx];
  return k !== null && k !== undefined && TILE_PROPS[k].solid;
};

/** Something to stand on at (tx, ty): ground or a one-way ledge. */
const isLedge = (level: Level, tx: number, ty: number): boolean => {
  const k = level.tiles[ty]?.[tx];
  return k !== null && k !== undefined && TILE_PROPS[k].standable && (TILE_PROPS[k].solid || TILE_PROPS[k].oneWay);
};

/** A ledge at (tx, ty) with room for Arni to stand on it. */
const standableLedge = (level: Level, tx: number, ty: number): boolean => {
  if (!isLedge(level, tx, ty)) return false;
  for (let d = 1; d <= HEAD_TILES; d++) if (isSolid(level, tx, ty - d)) return false;
  return true;
};

/** Everything unsafe about the level's lifts. Empty = every lift is safe. */
export function liftProblems(level: Level): LiftProblem[] {
  const out: LiftProblem[] = [];
  const rise = jumpReach().rise;
  const w = PLATFORM.widthTiles;
  const lifts = level.spawns.filter((l) => l.kind === "platformV");
  const hopReach = plainJumpApexPx() - HOP_MARGIN_PX;
  const standH = bodyFor("stand").height;
  for (const s of lifts) {
    const top = s.ty - PLATFORM.rangeTiles;
    // crush: the path, and the head room above the highest spot a rider stands
    let blocked = false;
    for (let ty = top - HEAD_TILES; ty <= s.ty; ty++) for (let tx = s.tx; tx < s.tx + w; tx++) if (isSolid(level, tx, ty)) blocked = true;
    if (blocked) out.push({ tx: s.tx, ty: s.ty, why: "crush" });
    // the columns a rider steps or hops to: beside the slab, or one tile off
    const sides = [s.tx - 1, s.tx - 2, s.tx + w, s.tx + w + 1];
    // boarding: a ledge level with the resting spot, or up to a jump below it (the slab may hang a tile over the floor)
    let board = false;
    for (const tx of sides) for (let g = s.ty; g <= s.ty + rise; g++) if (standableLedge(level, tx, g)) board = true;
    // chained lifts: the one below (within a hop) is the way on
    const chained = (o: { tx: number; ty: number }) => o !== s && Math.abs(o.tx - s.tx) <= CHAIN_REACH_TILES;
    const below = lifts.filter((o) => chained(o) && o.ty > s.ty).sort((a, b) => a.ty - b.ty)[0];
    const above = lifts.filter((o) => chained(o) && o.ty < s.ty).sort((a, b) => b.ty - a.ty)[0];
    if (below && (below.ty - s.ty) * TILE_SIZE <= hopReach) board = true;
    if (!board) out.push({ tx: s.tx, ty: s.ty, why: "noBoarding" });
    // exit: a ledge no higher than a jump above the top spot (or level with it)
    let exit = false;
    for (const tx of sides) for (let g = top - rise; g <= top; g++) if (standableLedge(level, tx, g)) exit = true;
    if (above && (s.ty - above.ty) * TILE_SIZE <= hopReach) exit = true;
    if (!exit) out.push({ tx: s.tx, ty: s.ty, why: "noExit" });
    if (above) {
      const gap = (s.ty - above.ty) * TILE_SIZE;
      if (gap - PLATFORM.heightPx < standH) out.push({ tx: s.tx, ty: s.ty, why: "headroom" });
    }
  }
  return out;
}
