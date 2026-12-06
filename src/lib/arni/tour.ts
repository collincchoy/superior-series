/**
 * Nest Valley's first-visit tour (Arni 2, preview only): after the intro, an
 * arrow walks Arni to the nest to hatch the eggs he kept, then to the World 1
 * door. It ends the first time he goes through a door. Worked out from the
 * save; only the end is stored (`tourDone`).
 */
import { waitingEggs } from "./nest.js";
import type { SaveData } from "./save.js";

export type TourStep = "nest" | "door";

export function tourStep(s: SaveData): TourStep | null {
  if (!s.movedIn || s.tourDone) return null;
  const nothingHatched = Object.keys(s.hatched).length === 0;
  return nothingHatched && waitingEggs(s).length > 0 ? "nest" : "door";
}

export function finishTour(s: SaveData): SaveData {
  return s.tourDone ? s : { ...s, tourDone: true };
}
