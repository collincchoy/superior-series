/**
 * The super jump prompt (Sunny Start). The first level's tall wall needs a fully charged crouch jump,
 * and nothing else teaches it: a prompt by the wall says to hold ↓, then, once the charge is full, to
 * jump. The deciding is pure; scenes/systems/SuperJumpHint.ts draws it.
 */
import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import type { TilePos } from "./level/parseLevel.js";
import type { PlayerState } from "./player.js";
import { TUNING } from "./tuning.js";

/** How far before the wall Arni's middle may be (px). */
const NEAR_X_PX = TILE_SIZE * 7;

/** The prompt's words, with the controls the player really has (like slamHintText). */
export function superJumpHintText(touch: boolean, ready: boolean): string {
  if (touch) return ready ? "Keep holding ▼ and JUMP!" : "Super jump: hold ▼";
  return ready ? "Keep holding ↓ and jump!" : "Super jump: hold ↓";
}

/** Is the charge full? (The "ready" sound comes at `chargeMinMs`, too early to clear a 4-tile wall.) */
export function superJumpReady(p: Pick<PlayerState, "chargeMs">): boolean {
  return p.chargeMs >= TUNING.chargeMaxMs;
}

/** Is Arni just left of the wall (its bottom left tile), on the ground or jumping at it? */
export function superJumpHintNear(wall: TilePos, arni: Rect): boolean {
  const before = wall.tx * TILE_SIZE - (arni.left + arni.right) / 2;
  return before > 0 && before <= NEAR_X_PX;
}
