import { TILE_SIZE } from "../constants.js";
import type { Pose } from "../player.js";
import { MEGA } from "../tuning.js";
import { isSolidTile, rectHitsSolid } from "./collision.js";
import type { Level } from "./parseLevel.js";

/**
 * Where to centre a body of `width` × `height` standing on `bottom` near `cx`
 * so it overlaps no solid tile, or null if the gap is too narrow.
 *
 * A pose change can widen Arni's box (crouch is wider than stand). Growing it
 * in place pushes it into a wall by more than the physics engine will
 * separate, and Arni ends up inside the tile. Sliding it clear first fixes that.
 */
export function fitBodyX(level: Level, cx: number, bottom: number, width: number, height: number, baby = false): number | null {
  const top = bottom - height;
  const hw = width / 2;
  if (!rectHitsSolid(level, cx - hw, top, cx + hw, bottom - 1, baby)) return cx;

  const ty0 = Math.floor(top / TILE_SIZE);
  const ty1 = Math.ceil(bottom / TILE_SIZE) - 1;
  const columnBlocked = (tx: number) => {
    for (let ty = ty0; ty <= ty1; ty++) if (isSolidTile(level, tx, ty, baby)) return true;
    return false;
  };

  const home = Math.floor(cx / TILE_SIZE);
  if (columnBlocked(home)) return null;
  let lx = home;
  while (!columnBlocked(lx - 1)) lx--;
  let rx = home;
  while (!columnBlocked(rx + 1)) rx++;
  const left = lx * TILE_SIZE;
  const right = (rx + 1) * TILE_SIZE;
  if (right - left < width) return null;
  return Math.min(Math.max(cx, left + hw), right - hw);
}

/**
 * Room to be Mega Arni (a body twice his size) standing on `bottom` near `cx`:
 * the centre to grow on (slid clear of a wall beside him, as `fitBodyX` does),
 * or null if the space is too low or too narrow. The test is the standing
 * height at the widest of the standing and current (`pose`) bodies, since a
 * crouch or slide is wider than standing: so he can also stand up, and
 * change pose, wherever he grows.
 */
export function megaRoomX(level: Level, cx: number, bottom: number, pose: Pose = "stand"): number | null {
  const { width, height } = MEGA.bodies.stand;
  return fitBodyX(level, cx, bottom, Math.max(width, MEGA.bodies[pose].width), height);
}

/**
 * Is it too tight for him to stay Mega here: would his standing body (at the
 * widest of standing and `pose`) overlap a solid tile? (A few pixels of
 * overlap, the sort physics leaves against a wall, don't count, and neither
 * does his feet's own row.)
 */
export function megaTooTight(level: Level, cx: number, bottom: number, pose: Pose = "stand"): boolean {
  const { width, height } = MEGA.bodies.stand;
  const w = Math.max(width, MEGA.bodies[pose].width);
  const slop = MEGA.tightSlop;
  return rectHitsSolid(level, cx - w / 2 + slop, bottom - height + slop, cx + w / 2 - slop, bottom - 1);
}
