/**
 * Where a boss's summoned minions appear in its arena: pure placement, shared
 * by every boss (the arena runtime, scenes/systems/Boss.ts, drops them in).
 */
import type { Arena } from "./arena.js";
import type { SummonSpot } from "./bossDef.js";
import { TILE_SIZE as T } from "./constants.js";
import { isSolidTile } from "./level/collision.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

export interface SummonPoint {
  /** Centre x (px). */
  x: number;
  /** The surface it lands on (px): its feet end up here. */
  landY: number;
  /** Which way it faces when it arrives. */
  facing: 1 | -1;
}

/** Runs of one-way scaffold (standable, not solid) inside the arena, a few rows above its floor. */
function scaffoldRuns(level: Level, arena: Arena): { tx0: number; tx1: number; ty: number }[] {
  const runs: { tx0: number; tx1: number; ty: number }[] = [];
  for (let ty = arena.floorTy - 4; ty <= arena.floorTy; ty++) {
    let start = -1;
    for (let tx = arena.leftTx; tx <= arena.rightTx + 1; tx++) {
      const tile = tx <= arena.rightTx ? level.tiles[ty]?.[tx] : null;
      const ledge = tile != null && TILE_PROPS[tile].standable && !isSolidTile(level, tx, ty);
      if (ledge && start < 0) start = tx;
      if (!ledge && start >= 0) {
        runs.push({ tx0: start, tx1: tx - 1, ty });
        start = -1;
      }
    }
  }
  return runs.sort((a, b) => a.tx0 - b.tx0);
}

/** `n` floor spots spread evenly between the arena's left side and the throne. */
function floorRow(arena: Arena, n: number): SummonPoint[] {
  const floor = (arena.floorTy + 1) * T;
  const left = arena.leftTx + 2;
  const right = arena.rex.tx - 2;
  const out: SummonPoint[] = [];
  for (let i = 0; i < n; i++) {
    const tx = n === 1 ? Math.round((left + right) / 2) : Math.round(left + ((right - left) * i) / (n - 1));
    out.push({ x: (tx + 0.5) * T, landY: floor, facing: -1 });
  }
  return out;
}

/**
 * Where `count` summoned minions appear (`landY` is the surface they land on;
 * the boss's action says how far above it they drop in):
 * - `spread`: spread along the arena floor, facing in turn (Rex's minions; the live game's spacing runs past the right wall for 3+, so only the preview spaces them evenly);
 * - `throne`: dropped onto the floor before the throne;
 * - `scaffolds`: on the arena's scaffolds, plus the floor by the throne;
 * - `row`: in a row across the floor;
 * - `middle`: one spot in the middle of the arena floor (the Goat King's lesson goat);
 * - `right`: side by side, coming in from the right wall (a kid herd).
 */
export function summonSpots(level: Level, arena: Arena, at: SummonSpot, count: number, preview = false): SummonPoint[] {
  if (count <= 0) return [];
  const floor = (arena.floorTy + 1) * T;
  const out: SummonPoint[] = [];
  switch (at) {
    case "spread":
      if (preview) {
        // Spread evenly inside the arena (the old spacing put the 3rd and 4th past the right wall).
        const lo = arena.leftTx + 2;
        const hi = arena.rightTx - 2;
        for (let i = 0; i < count; i++) out.push({ x: (count === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * i) / (count - 1)) * T, landY: floor, facing: i % 2 === 0 ? 1 : -1 });
        return out;
      }
      for (let i = 0; i < count; i++) out.push({ x: (arena.leftTx + 2 + i * (arena.rightTx - arena.leftTx - 4)) * T, landY: floor, facing: i % 2 === 0 ? 1 : -1 });
      return out;
    case "throne":
      for (let i = 0; i < count; i++) out.push({ x: (Math.max(arena.leftTx + 1, arena.rex.tx - 2 - 2 * i) + 0.5) * T, landY: floor, facing: -1 });
      return out;
    case "middle":
      return [{ x: (Math.round((arena.leftTx + arena.rightTx + 1) / 2) + 0.5) * T, landY: floor, facing: -1 }];
    case "right":
      for (let i = 0; i < count; i++) out.push({ x: (Math.max(arena.leftTx, arena.rightTx - i) + 0.5) * T, landY: floor, facing: -1 });
      return out;
    case "row":
      return floorRow(arena, count);
    case "scaffolds": {
      const spots: SummonPoint[] = scaffoldRuns(level, arena).map((r) => ({ x: ((r.tx0 + r.tx1) / 2 + 0.5) * T, landY: r.ty * T, facing: -1 as const }));
      spots.push({ x: (arena.rex.tx - 3 + 0.5) * T, landY: floor, facing: -1 });
      const extra = floorRow(arena, Math.max(1, count));
      for (let i = 0; spots.length < count && i < extra.length; i++) spots.push(extra[i]);
      return spots.slice(0, count);
    }
  }
}
