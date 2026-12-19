import { TILE_SIZE } from "../constants.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";

/**
 * Does this tile block movement from every side?
 * Off the left/right edge counts as a wall; above/below the level is open.
 * `baby`: Baby Arni's form, which mouse holes let through.
 */
export function isSolidTile(level: Level, tx: number, ty: number, baby = false): boolean {
  if (tx < 0 || tx >= level.width) return true;
  if (ty < 0 || ty >= level.height) return false;
  const kind = level.tiles[ty][tx];
  if (kind === null) return false;
  const props = TILE_PROPS[kind];
  // A mouse hole is a wall to everyone but Baby Arni.
  return props.solid && !(baby && props.babyPass);
}

/**
 * The box Arni's body is kept inside, and which of its sides stop him. Matches
 * isSolidTile: walls at the left and right edge, open sky above, and open below
 * so pits still work.
 */
export function worldEdges(level: Level): { x: number; width: number; height: number; left: boolean; right: boolean; up: boolean; down: boolean } {
  return { x: 0, width: level.width * TILE_SIZE, height: level.height * TILE_SIZE, left: true, right: true, up: false, down: false };
}

/** How far past its body edge a walker looks for a ledge or wall. */
const LEDGE_LOOK = 24;
const WALL_LOOK = 14;

/** Is there something to stand on just ahead of a walker's feet? */
export function groundAhead(level: Level, x: number, feetY: number, dir: 1 | -1, halfW: number): boolean {
  const tx = Math.floor((x + dir * (halfW + LEDGE_LOOK)) / TILE_SIZE);
  const ty = Math.floor((feetY + 2) / TILE_SIZE);
  if (tx < 0 || tx >= level.width || ty < 0 || ty >= level.height) return false;
  const kind = level.tiles[ty][tx];
  return kind !== null && TILE_PROPS[kind].standable;
}

/** Is a wall right in front of a walker (at knee or head height)? */
export function wallAhead(
  level: Level,
  x: number,
  feetY: number,
  height: number,
  dir: 1 | -1,
  halfW: number,
): boolean {
  const tx = Math.floor((x + dir * (halfW + WALL_LOOK)) / TILE_SIZE);
  return [feetY - 8, feetY - height + 8].some((y) => isSolidTile(level, tx, Math.floor(y / TILE_SIZE)));
}

/** Does the world-pixel rect overlap any solid tile? Touching edges don't count. */
export function rectHitsSolid(
  level: Level,
  left: number,
  top: number,
  right: number,
  bottom: number,
  baby = false,
): boolean {
  const tx0 = Math.floor(left / TILE_SIZE);
  const tx1 = Math.ceil(right / TILE_SIZE) - 1;
  const ty0 = Math.floor(top / TILE_SIZE);
  const ty1 = Math.ceil(bottom / TILE_SIZE) - 1;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (isSolidTile(level, tx, ty, baby)) return true;
    }
  }
  return false;
}

/** How far past Arni's side the claws reach for a wall. */
const CLAW_REACH = 3;

/**
 * Is there a wall Arni's claws can hold right beside his upper body
 * (`side` -1 = left, 1 = right)? Only real tiles count: hazards can't be
 * climbed, and neither can the level's invisible side edges. Checking only
 * the upper half means the wall "ends" once his head and shoulders clear it.
 */
export function climbableWall(level: Level, left: number, top: number, right: number, bottom: number, side: -1 | 1, baby = false): boolean {
  const x0 = side < 0 ? left - CLAW_REACH : right;
  const x1 = side < 0 ? left : right + CLAW_REACH;
  const y0 = top + 4;
  const y1 = top + (bottom - top) / 2;
  const tx0 = Math.floor(x0 / TILE_SIZE);
  const tx1 = Math.ceil(x1 / TILE_SIZE) - 1;
  const ty0 = Math.floor(y0 / TILE_SIZE);
  const ty1 = Math.ceil(y1 / TILE_SIZE) - 1;
  for (let ty = Math.max(0, ty0); ty <= Math.min(level.height - 1, ty1); ty++) {
    for (let tx = Math.max(0, tx0); tx <= Math.min(level.width - 1, tx1); tx++) {
      const kind = level.tiles[ty][tx];
      if (kind !== null && TILE_PROPS[kind].solid && !TILE_PROPS[kind].hazard && !(baby && TILE_PROPS[kind].babyPass)) return true;
    }
  }
  return false;
}

export interface Faces {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/**
 * A plain solid block (not a hazard, a one-way branch, an open gate or a mouse hole, which Baby Arni
 * passes: the block beside it keeps its face, so he can't slip through it): it covers its neighbour's face.
 */
function covers(level: Level, tx: number, ty: number): boolean {
  const kind = level.tiles[ty]?.[tx];
  return !!kind && TILE_PROPS[kind].solid && !TILE_PROPS[kind].hazard && !TILE_PROPS[kind].babyPass;
}

/**
 * Which sides of a tile can be bumped into: the ones not pressed against
 * another solid block. Turning the hidden ones off stops Arni snagging on
 * the seams of a wall while he slides up or down it (Arni 2 preview).
 */
export function exposedFaces(level: Level, tx: number, ty: number): Faces {
  return {
    up: !covers(level, tx, ty - 1),
    down: !covers(level, tx, ty + 1),
    left: !covers(level, tx - 1, ty),
    right: !covers(level, tx + 1, ty),
  };
}
