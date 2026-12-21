import type { Theme } from "./assets.js";
import { ENCORE_WORLD, KEEP_WORLD, LEVELS, type WorldId } from "./level/levels/index.js";

const NODE_COLOURS: Record<Theme, number> = {
  volcano: 0xd06a3c,
  factory: 0x3f7fa6,
  peaks: 0x5fa8c9,
  keep: 0x8a6a4a,
  lagoon: 0x2fa6c6,
  // Captain Plantain's ship: deep sea water, a shade darker than the lagoon.
  ship: 0x1f7f95,
  sky: 0x6fb7ff,
  airship: 0x9a7bd6,
  // Starry Encore: sunflower gold, then the night sky's deep blue.
  sunflowers: 0xe0a82e,
  starry: 0x2f4fa8,
};

/** The colour of a level's stop on the map. */
export function nodeColour(theme: Theme): number {
  return NODE_COLOURS[theme];
}

/** A level's label in its world's list (Arni 2 preview): "3-1" … "5-5", "K-1" … for Goat Keep, and "E-1", "E-2" for Starry Encore. `ordinal` counts from 1. */
export function worldLevelLabel(world: WorldId, ordinal: number): string {
  return `${world === KEEP_WORLD ? "K" : world === ENCORE_WORLD ? "E" : world}-${ordinal}`;
}

/** A level's name in the pause menu, numbered as the map it's on shows it: "3-1 · …" in a world's list, "Level 3 · …" on the old map. Null for a sandbox. */
export function levelTitle(index: number, movedIn: boolean): string | null {
  const def = LEVELS[index];
  if (!def) return null;
  const ordinal = LEVELS.filter((l, i) => i <= index && l.world === def.world).length;
  return `${movedIn ? worldLevelLabel(def.world, ordinal) : `Level ${def.number}`} · ${def.name}`;
}
