import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/** At most this many seaweed and coral pieces in a level (cheap on a small iPad). */
export const LAGOON_DECOR_CAP = 40;

export interface DecorSpot {
  tx: number;
  /** The open cell the piece stands in (its bottom edge sits on the ground below). */
  ty: number;
  kind: "seaweed" | "coral";
}

const hash = (tx: number, ty: number): number => {
  let h = (tx * 73856093) ^ (ty * 19349663);
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
};

/** Seaweed and coral on about one in three ground tiles open above, spread evenly and the same every time. */
export function decorSpots(level: Level): DecorSpot[] {
  const all: DecorSpot[] = [];
  for (let ty = 0; ty < level.height - 1; ty++)
    for (let tx = 0; tx < level.width; tx++) {
      const above = level.tiles[ty][tx];
      const below = level.tiles[ty + 1][tx];
      if (above !== null || below !== "ground" || TILE_PROPS[below].hazard) continue;
      const h = hash(tx, ty);
      if (h % 3 !== 0) continue;
      all.push({ tx, ty, kind: (h >>> 4) % 2 === 0 ? "seaweed" : "coral" });
    }
  if (all.length <= LAGOON_DECOR_CAP) return all;
  const out: DecorSpot[] = [];
  for (let i = 0; i < LAGOON_DECOR_CAP; i++) out.push(all[Math.floor((i * all.length) / LAGOON_DECOR_CAP)]);
  return out;
}
