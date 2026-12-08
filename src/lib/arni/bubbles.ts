import type { Level } from "./level/parseLevel.js";
import { isWaterAt } from "./water.js";

/**
 * Air bubbles (World 4: Lagoon; Arni 2 preview only): decoration, nothing
 * more. They drift up through the water in view and pop at the surface. A
 * small pool is recycled, so they cost almost nothing.
 */
export const BUBBLES = { cap: 14, riseMin: 40, riseMax: 90, swayPx: 6 } as const;

export interface Bubble {
  x: number;
  y: number;
  /** Rise speed (px/s). */
  speed: number;
  /** Sway offset (radians). */
  phase: number;
}

export interface View {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A new bubble somewhere in open water in view (tries a few times), or null if there's none. */
export function spawnBubble(level: Level, surfaceY: number, view: View, rand: () => number): Bubble | null {
  const top = Math.max(view.y, surfaceY);
  const span = view.y + view.height - top;
  if (span <= 0) return null;
  for (let i = 0; i < 4; i++) {
    const x = view.x + rand() * view.width;
    const y = top + rand() * span;
    if (isWaterAt(level, surfaceY, x, y)) return { x, y, speed: BUBBLES.riseMin + rand() * (BUBBLES.riseMax - BUBBLES.riseMin), phase: rand() * Math.PI * 2 };
  }
  return null;
}

/** Still in the water (under the line, in open water)? Otherwise it pops. */
export function bubbleAlive(level: Level, surfaceY: number, b: Bubble): boolean {
  return isWaterAt(level, surfaceY, b.x, b.y);
}

/** Where the bubble is sideways at time `ms`: a gentle sway around its own x. */
export function bubbleX(b: Bubble, ms: number): number {
  return b.x + Math.sin(ms / 400 + b.phase) * BUBBLES.swayPx;
}
