import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/**
 * Icicles (`!`, World 3; Arni 2 preview only). One hangs from the block
 * above its cell. When Arni walks under it, it shakes for a moment, drops,
 * shatters on whatever is below and grows back a few seconds later.
 */
export const ICICLE = {
  /** How far either side of the icicle's middle Arni's middle sets it off (px). */
  triggerHalfWidth: 40,
  /** How many rows below the icicle Arni's feet can be and still set it off. */
  rangeTiles: 6,
  /** The warning wobble before it lets go. */
  shakeMs: 380,
  gravity: 2600,
  maxFallSpeed: 1100,
  /** From shattering to hanging again. */
  regrowMs: 3000,
  /** The spike's tip, measured down from the top of its cell (px). */
  tipY: 58,
  /** Half the width of the part that hurts (px). */
  halfWidth: 11,
} as const;

export type IciclePhase = "hanging" | "shaking" | "falling" | "gone";

export interface Icicle {
  phase: IciclePhase;
  /** Middle of the icicle (px). */
  x: number;
  /** Top of the icicle (px); the top of its cell while hanging. */
  y: number;
  /** Where it hangs from (and grows back). */
  y0: number;
  vy: number;
  /** Time in the current phase. */
  ms: number;
  /** True only on the step it hit the floor. */
  justShattered: boolean;
}

export function newIcicle(tx: number, ty: number): Icicle {
  const y0 = ty * TILE_SIZE;
  return { phase: "hanging", x: tx * TILE_SIZE + TILE_SIZE / 2, y: y0, y0, vy: 0, ms: 0, justShattered: false };
}

const blocks = (level: Level, tx: number, ty: number): boolean => {
  const kind = level.tiles[ty]?.[tx];
  return !!kind && (TILE_PROPS[kind].solid || TILE_PROPS[kind].standable);
};

/** Is there a block above to hang from? (Level tests check every icicle has one.) */
export function icicleHangs(level: Level, tx: number, ty: number): boolean {
  return ty > 0 && !!level.tiles[ty - 1][tx] && TILE_PROPS[level.tiles[ty - 1][tx]!].solid;
}

/** The y (px) where a falling icicle from this cell shatters: the first block below, or just past the bottom of the level. */
export function icicleFloorY(level: Level, tx: number, ty: number): number {
  for (let y = ty + 1; y < level.height; y++) if (blocks(level, tx, y)) return y * TILE_SIZE;
  return (level.height + 1) * TILE_SIZE;
}

/** Is Arni under this icicle, close enough, with nothing solid in between? */
export function icicleTriggered(level: Level, tx: number, ty: number, arni: Rect): boolean {
  const mid = tx * TILE_SIZE + TILE_SIZE / 2;
  if (Math.abs((arni.left + arni.right) / 2 - mid) > ICICLE.triggerHalfWidth) return false;
  const below = (ty + 1) * TILE_SIZE;
  if (arni.top < below - TILE_SIZE / 2) return false;
  if ((arni.bottom - below) / TILE_SIZE > ICICLE.rangeTiles) return false;
  const lastRow = Math.floor((arni.top - 1) / TILE_SIZE);
  for (let y = ty + 1; y <= lastRow; y++) {
    const kind = level.tiles[y]?.[tx];
    if (kind && TILE_PROPS[kind].solid) return false;
  }
  return true;
}

/** Advance one icicle. Once it starts shaking it falls whether or not Arni stays. A crash icicle (Banana Split's lake) gives its own, longer warning. */
export function stepIcicle(ic: Icicle, dtMs: number, triggered: boolean, floorY: number, shakeMs: number = ICICLE.shakeMs): Icicle {
  const s: Icicle = { ...ic, justShattered: false };
  switch (s.phase) {
    case "hanging":
      if (triggered) return { ...s, phase: "shaking", ms: 0 };
      return s;
    case "shaking":
      s.ms += dtMs;
      if (s.ms >= shakeMs) return { ...s, phase: "falling", ms: 0, vy: 0 };
      return s;
    case "falling": {
      const dt = dtMs / 1000;
      s.vy = Math.min(s.vy + ICICLE.gravity * dt, ICICLE.maxFallSpeed);
      s.y += s.vy * dt;
      if (s.y + ICICLE.tipY >= floorY) {
        return { ...s, phase: "gone", ms: 0, vy: 0, y: floorY - ICICLE.tipY, justShattered: true };
      }
      return s;
    }
    case "gone":
      s.ms += dtMs;
      if (s.ms >= ICICLE.regrowMs) return { ...s, phase: "hanging", ms: 0, y: s.y0 };
      return s;
  }
}

/** It hit Arni: it breaks on him (and grows back as usual). */
export function shatterIcicle(ic: Icicle): Icicle {
  return { ...ic, phase: "gone", ms: 0, vy: 0, justShattered: true };
}

/** The part that hurts Arni: only a shaking or falling icicle. */
export function icicleRect(ic: Icicle): Rect | null {
  if (ic.phase !== "shaking" && ic.phase !== "falling") return null;
  return { left: ic.x - ICICLE.halfWidth, right: ic.x + ICICLE.halfWidth, top: ic.y + 6, bottom: ic.y + ICICLE.tipY };
}
