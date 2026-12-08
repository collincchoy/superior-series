import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { TILE_PROPS, type CurrentDir } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";
import { isWaterAt } from "./water.js";

/**
 * Water currents (`}` `{` `]` `[`; World 4: Lagoon; Arni 2 preview only).
 * A current tile is open water that flows one way. Unlike wind it's steady
 * (no gusts), and it only acts on a swimmer: out of the water, or in the
 * air above the line, it does nothing. The push is CURRENT.push (tuning.ts),
 * added to the swimmer's own speed in player.ts, so fins swim against it
 * and the doggy-paddle barely holds its own.
 *
 * Wind is a separate mechanism (wind.ts); it is not touched. Reachability
 * treats a current as plain open water, like the rest of the pool: any
 * water cell is a swim away (the paddle can always stroke up or sideways out
 * of a current's lane), so a current never walls a route. A level whose
 * only way on is straight upstream is a design mistake the model can't see.
 */
const VECTORS: Record<CurrentDir, { x: number; y: number }> = {
  right: { x: 1, y: 0 },
  left: { x: -1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

/** Which way the current pushes where Arni's middle is (full strength), or null: no current there, or that cell isn't under the water line. */
export function currentAt(level: Level, body: Rect, surfaceY: number): { x: number; y: number } | null {
  const mx = (body.left + body.right) / 2;
  const my = (body.top + body.bottom) / 2;
  const kind = level.tiles[Math.floor(my / TILE_SIZE)]?.[Math.floor(mx / TILE_SIZE)];
  const dir = kind ? TILE_PROPS[kind].current : null;
  if (!dir || !isWaterAt(level, surfaceY, mx, my)) return null;
  return VECTORS[dir];
}

export interface CurrentZone extends Rect {
  dir: CurrentDir;
}

/** Touching current cells that flow the same way, as bounding boxes (px): where the streaks go. */
export function currentZones(level: Level): CurrentZone[] {
  const seen = new Set<string>();
  const zones: CurrentZone[] = [];
  const dirAt = (tx: number, ty: number): CurrentDir | null => {
    const kind = level.tiles[ty]?.[tx];
    return kind ? TILE_PROPS[kind].current : null;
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

/** How many streaks a zone gets: about one per two tiles, at least 3, at most 8 (cheap on a small iPad). */
export function currentStreakCount(zone: Rect): number {
  const tiles = ((zone.right - zone.left) * (zone.bottom - zone.top)) / (TILE_SIZE * TILE_SIZE);
  return Math.max(3, Math.min(8, Math.round(tiles / 2)));
}
