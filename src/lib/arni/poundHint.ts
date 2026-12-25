/**
 * The pound switch prompt (Storm Tower). The one-time slam hint (slamHint.ts) shows levels earlier, so
 * a short prompt floats over a pound switch whenever Arni is near it, until the switch is pressed.
 * The deciding is pure; scenes/systems/PoundHint.ts draws it.
 */
import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import type { Level, TilePos } from "./level/parseLevel.js";

/** How near Arni's middle must be to the plate's, to either side (px). */
const NEAR_X_PX = TILE_SIZE * 6.5;
/** How far above the plate his feet may be (px): a jump over it still counts. */
const NEAR_ABOVE_PX = TILE_SIZE * 6;

/** The prompt's words, with the controls the player really has (like slamHintText). */
export function poundHintText(touch: boolean): string {
  return touch ? "Jump, then press ▼!" : "Jump, then press ↓!";
}

/** Every pound switch in the level. */
export function poundPlates(level: Level): TilePos[] {
  const out: TilePos[] = [];
  level.tiles.forEach((row, ty) => row.forEach((t, tx) => t === "poundSwitch" && out.push({ tx, ty })));
  return out;
}

/** Is Arni near this plate, on its floor or in the air above it (never on the floor below)? */
export function poundHintNear(plate: TilePos, arni: Rect): boolean {
  const dx = (arni.left + arni.right) / 2 - (plate.tx + 0.5) * TILE_SIZE;
  const above = plate.ty * TILE_SIZE - arni.bottom;
  return Math.abs(dx) <= NEAR_X_PX && above >= -TILE_SIZE / 2 && above <= NEAR_ABOVE_PX;
}
