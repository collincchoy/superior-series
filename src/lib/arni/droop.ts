/**
 * Drooping sunflowers (Starry Encore, world 4-B, level "Sunflowers"): a flower head is a one-way
 * platform while it is upright. Standing on it for a moment makes it shake (a telegraph), then it
 * droops and tips Arni off; later it springs back.
 *
 *   upright --(stood on DROOP.standMs)--> shaking --(shakeMs)--> drooped --(droopMs)--> recovering
 *   recovering --(recoverMs passed AND Arni not overlapping)--> upright
 *
 * Solid: upright and shaking. The shake commits: hopping off does not stop the droop. Standing
 * time only counts while Arni is on the flower; stepping off resets it. Pure logic, no Phaser.
 */
import { TILE_PROPS } from "./level/legend.js";
import type { Level, TilePos } from "./level/parseLevel.js";

export const DROOP = {
  /** Standing on an upright flower this long (ms) starts the shake: time to land, look and jump. */
  standMs: 700,
  /** The shaking telegraph, still solid (ms). */
  shakeMs: 300,
  /** Drooped and not solid (ms). */
  droopMs: 2000,
  /** Springing back up (ms): not solid until this has passed and Arni is clear of it. */
  recoverMs: 300,
} as const;

export type DroopState = "upright" | "shaking" | "drooped" | "recovering";

export interface Droop {
  state: DroopState;
  /** Time in the current state (upright: time stood on it), in ms. */
  ms: number;
}

export function newDroop(): Droop {
  return { state: "upright", ms: 0 };
}

/** Can Arni stand on a flower in this state? */
export function droopIsSolid(state: DroopState): boolean {
  return state === "upright" || state === "shaking";
}

/**
 * Advance one flower by `dtMs`. `standing`: Arni is standing on it now. `overlapping`: Arni's body
 * overlaps the flower's head (it won't turn solid under him while recovering).
 */
export function stepDroop(d: Droop, dtMs: number, standing: boolean, overlapping: boolean): Droop {
  switch (d.state) {
    case "upright": {
      if (!standing) return d.ms === 0 ? d : { state: "upright", ms: 0 };
      const ms = d.ms + dtMs;
      return ms >= DROOP.standMs ? { state: "shaking", ms: 0 } : { state: "upright", ms };
    }
    case "shaking": {
      const ms = d.ms + dtMs;
      return ms >= DROOP.shakeMs ? { state: "drooped", ms: 0 } : { state: "shaking", ms };
    }
    case "drooped": {
      const ms = d.ms + dtMs;
      return ms >= DROOP.droopMs ? { state: "recovering", ms: 0 } : { state: "drooped", ms };
    }
    default: {
      const ms = d.ms + dtMs;
      return ms >= DROOP.recoverMs && !overlapping ? { state: "upright", ms: 0 } : { state: "recovering", ms };
    }
  }
}

/** Where a flower sits. The spawn marks the head's left tile: the head's surface is the top of that cell. */
export const SUNFLOWER = {
  /** Tiles wide (the spawn marks the left one). */
  widthTiles: 2,
  /** Art size (px, all three frames). */
  artPx: 128,
  /** How far the head's surface is below the top of the art (px). */
  surfaceInArt: 34,
  /** One-way platform body: width (px) centred on the flower (as wide as the drawn head), and thickness. */
  bodyWidthPx: 112,
  bodyHeightPx: 14,
  /** Shake tween (px each way). */
  shakePx: 3,
} as const;

/** The row a flower's stem ends at: the top of the first solid ground under it, or the bottom of the level over a pit. */
export function stemFoot(level: Pick<Level, "tiles" | "height">, at: TilePos): number {
  for (let ty = at.ty + 1; ty < level.height; ty++) {
    const kind = level.tiles[ty][at.tx];
    if (kind && TILE_PROPS[kind].solid && !TILE_PROPS[kind].hazard) return ty;
  }
  return level.height;
}
