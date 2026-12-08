/**
 * Enemies-left cues (Arni 2 preview, Milestone 5.5): "10 left!", "5 left!" and
 * "LAST ONE!" as the foes of a level run out, and the pointer a super-rare
 * bolt-baby shows toward the last minion. Pure; the scene system flashes them.
 */
import type { Rarity } from "./babies.js";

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
