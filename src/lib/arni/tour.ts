/**
 * Nest Valley's first-visit walkthrough (Arni 2, preview only): after the
 * intro cards, the nest keeper (nestKeeper.ts) leads Arni through the nest:
 * hatch the first egg and make it his buddy, then the rest of the eggs, then
 * on to the World 1 door. It ends the first time he goes through a door.
 * Every step is worked out from the save; only the end is stored (`tourDone`).
 *
 * - "nest": eggs are waiting and nothing has hatched yet (a guided hatch).
 * - "more": the first baby has hatched, with eggs still waiting.
 * - "door": nothing left to hatch.
 */
import { waitingEggs } from "./nest.js";
import type { SaveData } from "./save.js";

export type TourStep = "nest" | "more" | "door";

/** Eggs earned and not hatched yet. */
export function eggsLeftToHatch(s: SaveData): number {
  return waitingEggs(s).length;
}

export function tourStep(s: SaveData): TourStep | null {
  if (!s.movedIn || s.tourDone) return null;
  if (eggsLeftToHatch(s) === 0) return "door";
  return Object.keys(s.hatched).length === 0 ? "nest" : "more";
}

export function finishTour(s: SaveData): SaveData {
  return s.tourDone ? s : { ...s, tourDone: true };
}
