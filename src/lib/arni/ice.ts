import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/**
 * World 3's ice (Arni 2, preview-only levels). Plain ice (`I`) is slippery;
 * thin ice (`-`) cracks when Arni stands on it, breaks a moment later and
 * grows back, except on a boss's frozen lake, where the hole stays.
 */
export const THIN_ICE = {
  /** From the first step: the cracks spread until it starts to give way. */
  breakingAtMs: 450,
  /** …and then it's gone (crumbly rock goes at 450 ms). */
  goneAtMs: 800,
  /** How long a hole stays open before the ice freezes over again. */
  regrowMs: 4000,
} as const;

export type ThinIceStage = "cracked" | "breaking" | "gone";

/** How far along thin ice is, `ms` after Arni first stood on it. */
export function thinIceStage(ms: number): ThinIceStage {
  if (ms >= THIN_ICE.goneAtMs) return "gone";
  return ms >= THIN_ICE.breakingAtMs ? "breaking" : "cracked";
}

/** Thin ice grows back in ordinary levels; on a boss's lake the arena shrinks for good. */
export function thinIceRegrows(goal: "boss" | "nest"): boolean {
  return goal !== "boss";
}

/** Is Arni standing on slippery ground? Goes by the tile under the middle of his feet. */
export function onSlipperyGround(level: Level, feet: Rect): boolean {
  const tx = Math.floor((feet.left + feet.right) / 2 / TILE_SIZE);
  const ty = Math.floor((feet.bottom + 1) / TILE_SIZE);
  const kind = level.tiles[ty]?.[tx];
  return !!kind && TILE_PROPS[kind].slippery;
}
