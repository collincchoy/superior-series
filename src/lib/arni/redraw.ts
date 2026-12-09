import { TILE_SIZE } from "./constants.js";

/**
 * "Does this need drawing again?" decisions for per-frame Graphics, kept pure
 * so they can be tested. Keys are plain mutable objects the caller reuses, so
 * asking each frame allocates nothing.
 */

/** What the water's fill depends on: the tiles in view, the surface line, and the level's tiles (a new object whenever a tile changes). */
export interface WaterFillKey {
  level: unknown;
  surface: number;
  tx0: number;
  tx1: number;
  ty0: number;
  ty1: number;
  /** Nothing to fill: the surface is at or below the bottom of the view. */
  empty: boolean;
}

export const newWaterFillKey = (): WaterFillKey => ({ level: null, surface: 0, tx0: 0, tx1: 0, ty0: 0, ty1: 0, empty: true });

/** Fill `out` with the fill window for this view and surface (the same cells the water draws). */
export function waterFillKeyInto(
  out: WaterFillKey,
  level: { width: number; height: number },
  view: { x: number; y: number; right: number; bottom: number },
  surface: number,
): WaterFillKey {
  const bottom = Math.min(view.bottom, level.height * TILE_SIZE);
  out.level = level;
  out.surface = surface;
  out.empty = surface >= bottom;
  if (out.empty) {
    out.tx0 = out.tx1 = out.ty0 = out.ty1 = 0;
    return out;
  }
  out.tx0 = Math.max(0, Math.floor(view.x / TILE_SIZE));
  out.tx1 = Math.min(level.width - 1, Math.floor(view.right / TILE_SIZE));
  out.ty0 = Math.max(0, Math.floor(Math.max(surface, view.y) / TILE_SIZE));
  out.ty1 = Math.min(level.height - 1, Math.floor((bottom - 1) / TILE_SIZE));
  return out;
}

export function copyWaterFillKey(to: WaterFillKey, from: WaterFillKey): void {
  to.level = from.level;
  to.surface = from.surface;
  to.tx0 = from.tx0;
  to.tx1 = from.tx1;
  to.ty0 = from.ty0;
  to.ty1 = from.ty1;
  to.empty = from.empty;
}

/** True when the fill must be redrawn: first draw, or something it depends on changed. */
export function waterFillChanged(drawn: WaterFillKey | null, next: WaterFillKey): boolean {
  if (!drawn) return true;
  if (drawn.level !== next.level || drawn.empty !== next.empty) return true;
  if (next.empty) return false;
  return drawn.surface !== next.surface || drawn.tx0 !== next.tx0 || drawn.tx1 !== next.tx1 || drawn.ty0 !== next.ty0 || drawn.ty1 !== next.ty1;
}

/** What the chase's static body (and lightning wash) depends on. */
export interface ChaseBodyKey {
  x: number;
  top: number;
  flash: boolean;
}

export const newChaseBodyKey = (): ChaseBodyKey => ({ x: 0, top: 0, flash: false });

export function copyChaseBodyKey(to: ChaseBodyKey, x: number, top: number, flash: boolean): void {
  to.x = x;
  to.top = top;
  to.flash = flash;
}

export function chaseBodyChanged(drawn: ChaseBodyKey | null, x: number, top: number, flash: boolean): boolean {
  return !drawn || drawn.x !== x || drawn.top !== top || drawn.flash !== flash;
}

/** The wall's lumps reach this far past the front (px): beyond it, nothing of it is on screen. */
const CHASE_LUMP_REACH = 60;

/** Some of the chase wall can be on screen (its body trails far to the left of the front, so only a front left of the view hides it). */
export function chaseFrontVisible(front: number, scrollX: number): boolean {
  return front + CHASE_LUMP_REACH > scrollX;
}

/**
 * A cap on how many cosmetic tweens run at once: `room()` is false when
 * `cap` of the added ones are still alive (finished ones are dropped in place).
 */
export class FxBudget<T> {
  private live: T[] = [];

  constructor(
    private cap: number,
    private alive: (t: T) => boolean,
  ) {}

  private prune(): void {
    let n = 0;
    for (let i = 0; i < this.live.length; i++) {
      if (this.alive(this.live[i])) this.live[n++] = this.live[i];
    }
    this.live.length = n;
  }

  count(): number {
    this.prune();
    return this.live.length;
  }

  room(): boolean {
    return this.count() < this.cap;
  }

  add(t: T): T {
    this.live.push(t);
    return t;
  }
}
