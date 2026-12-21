/**
 * Holding in the credits fast-forwards them, like an old video tape: the
 * picture shakes, bands of static roll up it, and a counter runs. Pure: the
 * numbers are here, scenes/systems/VcrOverlay.ts draws them.
 */
import { VIEW_HEIGHT } from "./constants.js";

/** Held for `afterMs` (so a tap does nothing), the tape runs `speed` times as fast until it's let go. */
export const FAST_FORWARD = { afterMs: 150, speed: 8 } as const;

/** How fast the tape runs, for a press held this long (`null`: nothing pressed). */
export function tapeSpeed(heldMs: number | null): number {
  return heldMs !== null && heldMs >= FAST_FORWARD.afterMs ? FAST_FORWARD.speed : 1;
}

/** The counter in the corner: h:mm:ss. */
export function tapeCounter(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

export interface VcrBand {
  y: number;
  h: number;
  /** How strong the band's grey is. Never enough to flash. */
  alpha: number;
}

const BANDS = [
  { h: 54, from: 0.2, pxPerMs: 0.55, alpha: 0.2 },
  { h: 30, from: 0.55, pxPerMs: 0.55, alpha: 0.14 },
  { h: 42, from: 0.9, pxPerMs: 0.55, alpha: 0.17 },
] as const;

/** The bands of static, `tMs` into fast-forwarding: they roll up the screen and come round again. */
export function vcrBands(tMs: number): VcrBand[] {
  return BANDS.map((b) => {
    const lap = VIEW_HEIGHT + b.h;
    const gone = (tMs * b.pxPerMs + b.from * lap) % lap;
    return { y: VIEW_HEIGHT - gone, h: b.h, alpha: b.alpha };
  });
}

/** How far the picture has slipped sideways (px). */
export function vcrJitter(tMs: number): number {
  return Math.round(Math.sin(tMs / 23) * 2 + Math.sin(tMs / 61) * 3);
}
