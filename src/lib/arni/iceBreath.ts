import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";

/**
 * Ice breath (amber `i`, World 3; Arni 2 preview only). SPECIAL blows a
 * short puff of frost; the first minion it touches freezes into a block of
 * ice Arni can stand on (a step, or a plug for a hazard), then thaws.
 */
export const FREEZE = {
  /** How long a minion stays frozen. */
  ms: 6000,
  /** It shakes and flickers for this long before it thaws. */
  thawWarnMs: 1200,
} as const;

export const BREATH = {
  /** The puff's speed and how far it goes (px). */
  speed: 560,
  rangePx: 4 * TILE_SIZE,
} as const;

/** Is a frozen minion (with `msLeft` to go) about to thaw? */
export function thawing(msLeft: number): boolean {
  return msLeft > 0 && msLeft < FREEZE.thawWarnMs;
}

/** The block a frozen minion becomes: one tile, standing where its feet were. */
export function frozenBlockRect(centerX: number, feetY: number): Rect {
  return { left: centerX - TILE_SIZE / 2, right: centerX + TILE_SIZE / 2, top: feetY - TILE_SIZE, bottom: feetY };
}
