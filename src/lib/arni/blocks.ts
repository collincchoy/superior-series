/** Smashing, bonking and cracking open blocks. Pure: returns new Levels, never mutates. */
import type { Rect } from "./combat.js";
import { TILE_SIZE as T } from "./constants.js";
import { TILE_PROPS, type PowerUpKind, type TileKind } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/** Coins that burst out of an amber block. */
export const AMBER_COINS = 3;

export interface TileHit {
  tx: number;
  ty: number;
  kind: TileKind;
}

export function tilesInRect(level: Level, r: Rect): TileHit[] {
  const out: TileHit[] = [];
  const tx0 = Math.max(0, Math.floor(r.left / T));
  const tx1 = Math.min(level.width - 1, Math.ceil(r.right / T) - 1);
  const ty0 = Math.max(0, Math.floor(r.top / T));
  const ty1 = Math.min(level.height - 1, Math.ceil(r.bottom / T) - 1);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const kind = level.tiles[ty][tx];
      if (kind) out.push({ tx, ty, kind });
    }
  }
  return out;
}

/** Blocks the tail whip affects: breakables smash, amber cracks open. */
export function whipTargets(level: Level, whip: Rect): TileHit[] {
  return tilesInRect(level, whip).filter((t) => TILE_PROPS[t.kind].breakable || t.kind === "amber");
}

/**
 * What a slam lands on (preview): everything the whip hits (breakables smash, amber cracks), plus
 * thin ice (it gives way at once) and pound switches (they press).
 */
export function slamTargets(level: Level, strip: Rect): TileHit[] {
  return tilesInRect(level, strip).filter((t) => TILE_PROPS[t.kind].breakable || t.kind === "amber" || t.kind === "thinIce" || t.kind === "poundSwitch");
}

export function withTile(level: Level, tx: number, ty: number, kind: TileKind | null): Level {
  const tiles = level.tiles.slice();
  tiles[ty] = tiles[ty].slice();
  tiles[ty][tx] = kind;
  return { ...level, tiles };
}

export function breakTile(level: Level, tx: number, ty: number): Level {
  const kind = level.tiles[ty]?.[tx];
  if (!kind || !TILE_PROPS[kind].breakable) return level;
  return withTile(level, tx, ty, null);
}

/** How far past Arni's front the dig claws reach. */
const DIG_REACH = 14;

/**
 * The block dig claws dig: the one Arni faces (at his feet, then his head),
 * or, holding ↓ or with nothing diggable ahead, the one under him (under his
 * middle, then either foot: he can stand across two tiles and still be held
 * up by the second after the first is dug).
 */
export function digTarget(level: Level, arni: Rect, facing: 1 | -1, down: boolean): TileHit | null {
  const at = (tx: number, ty: number): TileHit | null => {
    const kind = level.tiles[ty]?.[tx];
    return kind && TILE_PROPS[kind].diggable ? { tx, ty, kind } : null;
  };
  const cx = (arni.left + arni.right) / 2;
  const ty = Math.floor((arni.bottom + 2) / T);
  const front = facing > 0 ? arni.right - 1 : arni.left + 1;
  const back = facing > 0 ? arni.left + 1 : arni.right - 1;
  const below = at(Math.floor(cx / T), ty) ?? at(Math.floor(front / T), ty) ?? at(Math.floor(back / T), ty);
  if (down) return below;
  const ahead = Math.floor((facing > 0 ? arni.right + DIG_REACH : arni.left - DIG_REACH) / T);
  return at(ahead, Math.floor((arni.bottom - 8) / T)) ?? at(ahead, Math.floor((arni.top + 10) / T)) ?? below;
}

export function digTile(level: Level, tx: number, ty: number): Level {
  const kind = level.tiles[ty]?.[tx];
  if (!kind || !TILE_PROPS[kind].diggable) return level;
  return withTile(level, tx, ty, null);
}

export type AmberReward = { coins: number } | { powerUp: PowerUpKind };

export function hitAmber(level: Level, tx: number, ty: number): { level: Level; reward: AmberReward | null } {
  if (level.tiles[ty]?.[tx] !== "amber") return { level, reward: null };
  const powerUp = level.amberContents[`${tx},${ty}`];
  return { level: withTile(level, tx, ty, "spent"), reward: powerUp ? { powerUp } : { coins: AMBER_COINS } };
}

/**
 * The block Arni's head bumps while rising (the one nearest Arni's center),
 * or null. `arni` is Arni's body rect; contact counts within a few pixels.
 */
export function bonkTile(level: Level, arni: Rect, vy: number): TileHit | null {
  if (vy >= 0) return null;
  const ty = Math.floor((arni.top - 4) / T);
  if (ty < 0 || ty >= level.height) return null;
  const cx = (arni.left + arni.right) / 2;
  let best: TileHit | null = null;
  let bestDist = Infinity;
  for (let tx = Math.floor(arni.left / T); tx <= Math.floor((arni.right - 1) / T); tx++) {
    const kind = level.tiles[ty]?.[tx];
    if (!kind || !TILE_PROPS[kind].solid) continue;
    const dist = Math.abs(tx * T + T / 2 - cx);
    if (dist < bestDist) {
      best = { tx, ty, kind };
      bestDist = dist;
    }
  }
  return best;
}
