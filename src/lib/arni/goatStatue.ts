/**
 * The hub's goat statue (Arni 2 Milestone 5, preview only). Walk up and press
 * WHIP (or ↑): once goat mode is unlocked that switches it on or off,
 * before that the statue only drops a hint. Pure: the scene saves the result
 * and reskins (goatArt.needsReskin / BootScene.reloadSkins).
 * Design: docs/arni-2-plan.md, "Hub decorations" and "Goat mode".
 */
import { goatModeAvailable } from "./goatRewards.js";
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
