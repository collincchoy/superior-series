/**
 * The ground-pound slam as a base move (Arni 2 preview).
 *
 * Live game: the slam is the pound power-up. Holding it lets ↓ in mid-air slam, and every slam
 * breaks what is underfoot and sends the shockwave. Preview: ↓ in mid-air always slams (the slam
 * breaks what is underfoot, cracks thin ice and presses pound switches), and the pound power-up
 * only adds the shockwave (hits nearby minions, startles fainting goats, stuns a kid-goat herd).
 *
 * Baby Arni is too small to slam (↓ in the air does nothing, with or without the power). Mega Arni
 * slams like normal Arni (he already smashes whatever he touches).
 *
 * Pure: the scene asks these and draws the answer.
 */

import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";
import type { Rect } from "./combat.js";

/** The base slam (preview, no pound power) needs this much air under Arni's feet when ↓ is pressed (1.5 tiles), so a late tap just before landing doesn't break what he meant to stand on. */
export const SLAM_MIN_AIR_PX = TILE_SIZE * 1.5;

/** Open air straight below `feet` (px, to the nearest floor under either edge: solid or one-way), capped at `maxPx`. */
export function airBelowFeet(level: Level, feet: Rect, maxPx: number): number {
  const tx0 = Math.max(0, Math.floor(feet.left / TILE_SIZE));
  const tx1 = Math.min(level.width - 1, Math.floor((feet.right - 1) / TILE_SIZE));
  const row0 = Math.max(0, Math.floor(feet.bottom / TILE_SIZE));
  for (let ty = row0; ty < level.height; ty++) {
    const top = ty * TILE_SIZE;
    if (top - feet.bottom >= maxPx) return maxPx;
    for (let tx = tx0; tx <= tx1; tx++) {
      const kind = level.tiles[ty][tx];
      if (kind !== null && TILE_PROPS[kind].standable) return Math.min(maxPx, Math.max(0, top - feet.bottom));
    }
  }
  return maxPx;
}

/** May ↓ in mid-air start a slam? */
export function canSlam(preview: boolean, holdsPound: boolean, baby: boolean): boolean {
  return preview ? !baby : holdsPound;
}

/** Does a slam that just landed send the shockwave? (Live: always, a slam needs the power.) */
export function slamShockwave(preview: boolean, holdsPound: boolean): boolean {
  return preview ? holdsPound : true;
}

/** Does the landing also crack thin ice at once and press pound switches? (Preview only: the live game has neither.) */
export function slamTouchesIceAndSwitches(preview: boolean): boolean {
  return preview;
}
