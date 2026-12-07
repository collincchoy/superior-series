/**
 * What the Goat King's defeat unlocks (Arni 2 Milestone 5, preview only).
 * Everything is a pure function of the save: beating the King is the record of
 * his boss level (like Rex's statue keys off w1-5), so nothing extra is stored.
 * Design: docs/arni-2-plan.md, "Goats" (Reward).
 */
import type { SaveData } from "./save.js";

/** The Goat King's level (Goat Keep, world 3-B): its record in the save means he's beaten. */
export const GOAT_KING_LEVEL = "w3b-4";

export function goatKingBeaten(s: SaveData): boolean {
  return !!s.levels[GOAT_KING_LEVEL];
}

/** The hub statue can switch goat mode: the King is beaten (or the save says it's unlocked, e.g. `?dev=goat…`). */
export function goatModeAvailable(s: SaveData): boolean {
  return s.goatModeUnlocked || goatKingBeaten(s);
}
