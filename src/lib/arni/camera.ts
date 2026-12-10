/**
 * Camera and backdrop for tall (vertical) levels: Arni 2's climbs and falls.
 * v1's levels are all 14 rows high and keep exactly the camera and backdrop
 * they always had; only levels taller than TALL_LEVEL_ROWS get the vertical
 * parallax and look-ahead. Pure, so it's unit-tested; LevelScene applies it.
 */
import { VIEW_HEIGHT } from "./constants.js";
import type { Facing } from "./player.js";

export const CAMERA = {
  /** Levels with more rows than this are "tall". v1's levels have 14. */
  tallRows: 16,
  /** The far hills scroll at this fraction of the camera, sideways and (tall levels) up and down. */
  farScrollX: 0.3,
  farScrollY: 0.25,
  /** v1's follow offset: the camera sits a little above Arni. */
  baseOffsetY: 40,
  /**
   * Tall levels at rest: the camera sits well above Arni, so he stands low on the screen (about 3/4 down (in play the camera deadzone puts him between that and a little lower),
   * where v1's short levels end up when the bottom of the map stops the camera) and most of the screen shows
   * what is above him, instead of clamping him to the middle of the screen with the level's old surface cut off.
   */
  tallRestOffsetY: 190,
  /** Tall levels, climbing: still lower on the screen, to see more of what is above. */
  tallLookUpOffsetY: 270,
  /** Falling faster than this looks down (a short hop doesn't). */
  lookDownSpeed: 600,
  lookDownOffsetY: -150,
  /** Climbing a wall or flying up on the jet pack looks up. */
  lookUpOffsetY: 170,
} as const;

export function isTallLevel(rows: number): boolean {
  return rows > CAMERA.tallRows;
}

/**
 * Where the far hills go: `tileX` scrolls the strip sideways, `y` is the
 * strip's bottom edge on screen. Ordinary levels pin it to the bottom of the
 * screen; in a tall level it's there at the bottom of the level, and sinks
 * slowly (slower than the world) as the camera rises.
 */
export function farLayer(scrollX: number, scrollY: number, worldH: number, tall: boolean): { tileX: number; y: number } {
  const tileX = scrollX * CAMERA.farScrollX;
  if (!tall) return { tileX, y: VIEW_HEIGHT };
  const risen = Math.max(0, worldH - VIEW_HEIGHT - scrollY);
  return { tileX, y: VIEW_HEIGHT + risen * CAMERA.farScrollY };
}

/**
 * The camera's vertical follow offset (positive shows more above Arni).
 * `held`: a boss arena, a stage pan or a chase has the camera framed already (its own bounds and rules), so the
 * tall rest framing doesn't apply and the offsets are the ones they were.
 */
export function followOffsetY(p: { vy: number; grounded: boolean; clinging: Facing | 0; jetting?: boolean }, tall: boolean, held = false): number {
  if (!tall) return CAMERA.baseOffsetY;
  const free = !held;
  if ((p.clinging !== 0 || p.jetting) && p.vy < 0) return free ? CAMERA.tallLookUpOffsetY : CAMERA.lookUpOffsetY;
  if (!p.grounded && p.vy > CAMERA.lookDownSpeed) return CAMERA.lookDownOffsetY;
  return free ? CAMERA.tallRestOffsetY : CAMERA.baseOffsetY;
}

/** Where the camera's top edge ends up with the follow offset settled, a target `targetY` (Arni's centre) in a world `worldH` tall. */
export function settledScrollY(targetY: number, offsetY: number, worldH: number): number {
  return Math.max(0, Math.min(targetY - offsetY - VIEW_HEIGHT / 2, worldH - VIEW_HEIGHT));
}
