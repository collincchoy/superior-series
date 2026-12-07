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
