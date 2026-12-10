import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS, type WindDir } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/**
 * Wind (`>` `<` `'`; World 3, reused by Sky; Arni 2 preview only). Every
 * wind zone in a level gusts on the same clock: it blows for a couple of
 * seconds, then drops for a bit, and streaks flicker just before the next
 * gust so Arni can time it. Reachability assumes a steady push.
 */
export const WIND = {
  onMs: 2000,
  offMs: 1500,
  /** Easing in and out of a gust. */
  rampMs: 180,
  /** The warning before a gust, at the end of the lull. */
  warnMs: 600,
  /** The tallest updraft a level may have: one gust must carry Arni all the way up it. */
  maxUpdraftTiles: 10,
} as const;

const CYCLE = WIND.onMs + WIND.offMs;

/** How hard the wind is blowing at time `ms` (0 = calm, 1 = full gust). */
export function gustStrength(ms: number): number {
  const p = ((ms % CYCLE) + CYCLE) % CYCLE;
  if (p >= WIND.onMs) return 0;
  return Math.min(1, p / WIND.rampMs, (WIND.onMs - p) / WIND.rampMs);
}

/** Is the next gust about to start? */
export function gustWarning(ms: number): boolean {
  const p = ((ms % CYCLE) + CYCLE) % CYCLE;
  return p >= CYCLE - WIND.warnMs;
}

/** Did a new gust begin between these two times? (One whoosh per gust.) */
export function gustStarted(prevMs: number, ms: number): boolean {
  return Math.floor(prevMs / CYCLE) !== Math.floor(ms / CYCLE);
}

/** How the streaks show: bold in a gust, faint but visible in the lull, flashing as a warning. */
export const WIND_LOOK = { gustAlpha: 0.95, lullAlpha: 0.25, warnAlpha: 0.65 } as const;

/** Streak opacity at time `ms`. */
export function streakAlpha(ms: number): number {
  const L = WIND_LOOK;
  const flash = gustWarning(ms) ? L.lullAlpha + (L.warnAlpha - L.lullAlpha) * (0.5 + 0.5 * Math.sin(ms / 45)) : 0;
  return Math.max(L.lullAlpha + (L.gustAlpha - L.lullAlpha) * gustStrength(ms), flash);
}

/** How many streaks a wind zone gets: about one per tile and a half, at least 4, at most 16. */
export function streakCount(zone: Rect): number {
  const tiles = ((zone.right - zone.left) * (zone.bottom - zone.top)) / (TILE_SIZE * TILE_SIZE);
  return Math.max(4, Math.min(16, Math.round(tiles / 1.5)));
}

/** How hard a wind of direction `dir` blows when the gust is at `gust` (0..1): an updraft in a chase with steady updrafts never lets up. */
export function pushStrength(dir: WindDir, gust: number, steadyUp: boolean): number {
  return steadyUp && dir === "up" ? 1 : gust;
}

const VECTORS: Record<WindDir, { x: number; y: number }> = {
  right: { x: 1, y: 0 },
  left: { x: -1, y: 0 },
  up: { x: 0, y: -1 },
};

/** Which way the wind pushes where Arni's middle is (full strength), or null in still air. */
export function windAt(level: Level, body: Rect): { x: number; y: number } | null {
  const tx = Math.floor((body.left + body.right) / 2 / TILE_SIZE);
  const ty = Math.floor((body.top + body.bottom) / 2 / TILE_SIZE);
  const kind = level.tiles[ty]?.[tx];
  const dir = kind ? TILE_PROPS[kind].wind : null;
  return dir ? VECTORS[dir] : null;
}

export interface WindZone extends Rect {
  dir: WindDir;
}

/** Touching wind cells that blow the same way, as bounding boxes (px): where the streaks go. */
export function windZones(level: Level): WindZone[] {
  const seen = new Set<string>();
  const zones: WindZone[] = [];
  const dirAt = (tx: number, ty: number): WindDir | null => {
    const kind = level.tiles[ty]?.[tx];
    return kind ? TILE_PROPS[kind].wind : null;
  };
  for (let ty = 0; ty < level.height; ty++)
    for (let tx = 0; tx < level.width; tx++) {
      const dir = dirAt(tx, ty);
      if (!dir || seen.has(`${tx},${ty}`)) continue;
      let x0 = tx, x1 = tx, y0 = ty, y1 = ty;
      const stack = [[tx, ty]];
      seen.add(`${tx},${ty}`);
      while (stack.length) {
        const [x, y] = stack.pop()!;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const k = `${nx},${ny}`;
          if (seen.has(k) || dirAt(nx, ny) !== dir) continue;
          seen.add(k);
          stack.push([nx, ny]);
        }
      }
      zones.push({ dir, left: x0 * TILE_SIZE, right: (x1 + 1) * TILE_SIZE, top: y0 * TILE_SIZE, bottom: (y1 + 1) * TILE_SIZE });
    }
  return zones;
}
