import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/**
 * World 3's ice (Arni 2, preview-only levels). Plain ice (`I`) is slippery;
 * thin ice (`-`) cracks when Arni stands on it, breaks a moment later and
 * grows back.
 */
export const THIN_ICE = {
  /** From the first step: the cracks spread until it starts to give way. */
  breakingAtMs: 450,
  /** …and then it's gone (crumbly rock goes at 450 ms). */
  goneAtMs: 800,
  /** How long a hole stays open before the ice freezes over again. */
  regrowMs: 4000,
  /** On a boss's lake. */
  bossRegrowMs: 3000,
} as const;

export type ThinIceStage = "cracked" | "breaking" | "gone";

/** How far along thin ice is, `ms` after Arni first stood on it. */
export function thinIceStage(ms: number): ThinIceStage {
  if (ms >= THIN_ICE.goneAtMs) return "gone";
  return ms >= THIN_ICE.breakingAtMs ? "breaking" : "cracked";
}

/**
 * A ground-pound slam on thin ice (preview): no waiting for the cracks to spread. It starts to give way
 * at once and is gone a moment later, sooner than a walk-on (`goneAtMs`).
 */
export function slamIceSchedule(): { breakingAtMs: number; goneAtMs: number } {
  return { breakingAtMs: 0, goneAtMs: THIN_ICE.goneAtMs - THIN_ICE.breakingAtMs };
}

/** Thin ice always grows back; on a boss's lake it takes a little less time, so the fight keeps its floor. */
export function thinIceRegrowMs(goal: "boss" | "nest"): number {
  return goal === "boss" ? THIN_ICE.bossRegrowMs : THIN_ICE.regrowMs;
}

/** Is Arni standing on slippery ground? Goes by the tile under the middle of his feet. */
export function onSlipperyGround(level: Level, feet: Rect): boolean {
  const tx = Math.floor((feet.left + feet.right) / 2 / TILE_SIZE);
  const ty = Math.floor((feet.bottom + 1) / TILE_SIZE);
  const kind = level.tiles[ty]?.[tx];
  return !!kind && TILE_PROPS[kind].slippery;
}
