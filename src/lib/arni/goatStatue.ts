/**
 * The hub's goat statue (Arni 2 Milestone 5, preview only). Walk up and press
 * WHIP: once goat mode is unlocked that switches it on or off,
 * before that the statue only drops a hint. Pure: the scene saves the result
 * and reskins (goatArt.needsReskin / BootScene.reloadSkins).
 * Design: docs/arni-2-plan.md, "Hub decorations" and "Goat mode".
 */
import { TILE_SIZE } from "./constants.js";
import { DECORATIONS } from "./decorations.js";
import { GOAT_KING_LEVEL, goatModeAvailable } from "./goatRewards.js";
import { setGoatMode, type SaveData } from "./save.js";

export const GOAT_STATUE_HINT = "Beat the Goat King to wake me!";

export type StatuePress =
  /** Goat mode is now `on` (`save` is what to store). */
  | { kind: "toggled"; on: boolean; save: SaveData }
  | { kind: "hint"; text: string };

export function pressGoatStatue(s: SaveData): StatuePress {
  if (!goatModeAvailable(s)) return { kind: "hint", text: GOAT_STATUE_HINT };
  const on = !s.goatModeOn;
  return { kind: "toggled", on, save: setGoatMode(s, on) };
}

// ── Leaving the Keep after the Goat King ────────────────────────────

/** The victory screen's main button after the Goat King: out of the Keep, to the statue. */
export const KEEP_EXIT_LABEL = "Exit the Keep ▶";

/** What the (now golden) statue says when Arni comes out of the Keep: one line, then the other. */
export const GOAT_STATUE_TAUNT: readonly [string, string] = ["BAAAAAH.", "HIT ME IF YOU DARE."];

/** Beating this level leads out of the Keep to the hub's goat statue (the Goat King's). */
export function exitsToGoatStatue(levelId: string | undefined): boolean {
  return levelId === GOAT_KING_LEVEL;
}

/** Where Arni stands in the hub to meet the statue: on the floor, just left of it (tile; feet on the row below). */
export function goatStatueSpot(): { tx: number; ty: number } {
  const statue = DECORATIONS.filter((d) => d.id === "goatStatue")[0];
  return { tx: Math.floor((statue.x - statue.width / 2) / TILE_SIZE) - 1, ty: statue.groundTy };
}
