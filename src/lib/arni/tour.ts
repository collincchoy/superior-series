/**
 * Nest Valley's first-visit walkthrough (Arni 2, preview only): after the
 * intro cards, the nest keeper (nestKeeper.ts) leads Arni through the nest:
 * hatch the first egg and make it his buddy, then the rest of the eggs, then
 * on to the World 1 door. It ends the first time he goes through a door.
 * Every step is worked out from the save; only the end is stored (`tourDone`).
 *
 * - "nest": eggs are waiting and Arni has no buddy yet (a guided hatch, where
 *   Make buddy is required). Quitting before Make buddy guides the next egg.
 * - "more": he has his buddy, with eggs still waiting.
 * - "door": nothing left to hatch.
 */
import { claimFirstBuddy } from "./buddy.js";
import { waitingEggs } from "./nest.js";
import type { SaveData } from "./save.js";

export type TourStep = "nest" | "more" | "door";

/** Eggs earned and not hatched yet. */
export function eggsLeftToHatch(s: SaveData): number {
  return waitingEggs(s).length;
}

export function tourStep(s: SaveData): TourStep | null {
  if (!s.movedIn || s.tourDone) return null;
  const left = eggsLeftToHatch(s);
  if (left === 0) return "door";
  return s.buddy ? "more" : "nest";
}

/**
 * Nest Valley, before the walkthrough's step is worked out: if every egg has
 * hatched with no buddy picked (each guided hatch quit before Make buddy),
 * nothing is left to guide, so the first baby becomes the buddy. Any other
 * save comes back as it is.
 */
export function settleTour(s: SaveData): SaveData {
  if (!s.movedIn || s.tourDone || s.buddy || eggsLeftToHatch(s) > 0) return s;
  const first = Object.keys(s.hatched)[0];
  return first ? claimFirstBuddy(s, s.hatched[first]) : s;
}

export function finishTour(s: SaveData): SaveData {
  return s.tourDone ? s : { ...s, tourDone: true };
}
