import { TILE_SIZE } from "../constants.js";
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
