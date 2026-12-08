/**
 * Enemies-left cues (Arni 2 preview, Milestone 5.5): "10 left!", "5 left!" and
 * "LAST ONE!" as the foes of a level run out, and the pointer a super-rare
 * bolt-baby shows toward the last minion. Pure; the scene system flashes them.
 */
import type { Rarity } from "./babies.js";
import { TILE_SIZE } from "./constants.js";

export type LeftCue = "ten" | "five" | "last";
export const LEFT_CUES: readonly LeftCue[] = ["ten", "five", "last"];

/** A point in the level (pixels). */
export interface Spot {
  x: number;
  y: number;
}

/**
 * The cue for the foe count going from `before` to `after` (`total` = the
 * level's foes): 10 left only if the level had more than 10, 5 left only if it
 * had more than 5, LAST ONE when 1 is left (and there was more than 1). If one
 * hit crosses several, the lowest wins; going up or staying put says nothing.
 */
export function foesLeftCue(before: number, after: number, total: number): LeftCue | null {
  if (after >= before) return null;
  if (after === 1 && total > 1) return "last";
  if (before > 5 && after <= 5 && after >= 1 && total > 5) return "five";
  if (before > 10 && after <= 10 && after >= 1 && total > 10) return "ten";
  return null;
}

export function foesLeftText(cue: LeftCue): string {
  return cue === "ten" ? "10 left!" : cue === "five" ? "5 left!" : "LAST ONE!";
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
