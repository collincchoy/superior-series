/**
 * Enemies-left cues (Arni 2 preview, Milestone 5.5): "10 enemies remain!" and
 * "3 enemies remain!" as the foes of a level run out, the "last standing"
 * pointer for the final one, and the pointer a super-rare bolt-baby shows
 * toward the last minion. Pure; the scene system flashes them.
 */
import type { Rarity } from "./babies.js";
import { TILE_SIZE } from "./constants.js";

export type LeftCue = "ten" | "three";
export const LEFT_CUES: readonly LeftCue[] = ["ten", "three"];

/** A point in the level (pixels). */
export interface Spot {
  x: number;
  y: number;
}

/**
 * The cue for the foe count going from `before` to `after` (`total` = the
 * level's foes): "10 enemies remain" when it lands on exactly 10 (only if the
 * level had more than 10), "3 enemies remain" on exactly 3 (only if more than
 * 3). The last one has no flash: a pointer marks it instead.
 */
export function foesLeftCue(before: number, after: number, total: number): LeftCue | null {
  if (after >= before) return null;
  if (after === 3 && total > 3) return "three";
  if (after === 10 && total > 10) return "ten";
  return null;
}

export function foesLeftText(cue: LeftCue): string {
  return cue === "ten" ? "10 enemies remain!" : "3 enemies remain!";
}

/** The camera's window onto the level (pixels). */
export interface ViewRect {
  scrollX: number;
  scrollY: number;
  width: number;
  height: number;
}

/**
 * Where the last-standing chevron goes, in screen pixels, and which way it
 * points (radians, 0 = right, PI/2 = down). On screen it floats at the enemy
 * pointing down; off screen it sits on the edge nearest the enemy, `margin`
 * in from it, pointing toward it.
 */
export function pointerPlacement(at: Spot, view: ViewRect, margin: number): { x: number; y: number; angle: number; onScreen: boolean } {
  const sx = at.x - view.scrollX;
  const sy = at.y - view.scrollY;
  if (sx >= 0 && sx <= view.width && sy >= 0 && sy <= view.height) return { x: sx, y: sy, angle: Math.PI / 2, onScreen: true };
  const x = Math.min(view.width - margin, Math.max(margin, sx));
  const y = Math.min(view.height - margin, Math.max(margin, sy));
  return { x, y, angle: Math.atan2(sy - view.height / 2, sx - view.width / 2), onScreen: false };
}

/** The one minion left standing, or null (none, several, or foes still to come such as a Mush's splits or the boss). */
export function soleFoe(standing: readonly Spot[], left: number): Spot | null {
  return standing.length === 1 && left === 1 ? standing[0] : null;
}

/** The super-rare bolt-baby also points at the last minion standing. */
export function lastMinionPointer(rarity: Rarity, last: Spot | null): Spot | null {
  return rarity === "super" && last ? last : null;
}

// ── The boss gate ────────────────────────────────────────────────────
// A boss arena's gate rises behind Arni and shuts out any minion left on the
// near side. Every placed minion counts for the enemies accolade, so warn
// first, and never point at one that can no longer be reached.

/** How many tiles before the gate's trigger line the warning starts. */
export const GATE_WARN_TILES = 6;
/** Backing off this far (tiles) from the trigger line re-arms the warning. */
const REARM_TILES = GATE_WARN_TILES + 2;

/** A standing minion's x and how many foes it is (a Mush is 3). */
export interface FoeAt {
  x: number;
  weight: number;
}

/** Foes standing outside the gate (left of its right edge `gateRightX`). */
export function behindGate(foes: readonly FoeAt[], gateRightX: number): number {
  let n = 0;
  for (const f of foes) if (f.x < gateRightX) n += f.weight;
  return n;
}

/** Can Arni still get to this spot? `closedGateRightX`: the closed gate's right edge, or null while it is open. */
export function reachable(at: Spot, closedGateRightX: number | null): boolean {
  return closedGateRightX === null || at.x >= closedGateRightX;
}

export function leftBehindText(n: number): string {
  return n === 1 ? "1 banana left behind!" : `${n} bananas left behind!`;
}

/**
 * Arni's x against the line where the gate starts to rise (`triggerX`) with
 * `outside` foes beyond the gate: warn once inside the last few tiles before
 * it, and warn again if he backs off and comes back.
 */
/** Is Arni in the stretch just before the gate's trigger line? */
export function inGateWarnZone(arniX: number, triggerX: number): boolean {
  return arniX >= triggerX - GATE_WARN_TILES * TILE_SIZE && arniX < triggerX;
}

export function stepGateWarning(warned: boolean, arniX: number, triggerX: number, outside: number): { warn: boolean; warned: boolean } {
  if (inGateWarnZone(arniX, triggerX) && outside > 0 && !warned) return { warn: true, warned: true };
  if (arniX < triggerX - REARM_TILES * TILE_SIZE) return { warn: false, warned: false };
  return { warn: false, warned };
}
