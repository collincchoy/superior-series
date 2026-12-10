import type { Level } from "./parseLevel.js";
import { TILE_PROPS } from "./legend.js";

/**
 * One-way trap lint. Branches and clouds are one-way: Arni jumps up through them but can never drop
 * through. A pocket whose only way in is up through a one-way floor, with solid ceiling and walls, is a
 * soft lock: he goes in for the egg and can't leave.
 *
 * Height-blind and generous on purpose: air is free to move through in any direction, a one-way tile
 * can be entered from below or the side but never from above, and everything else that blocks (solids,
 * hazards, gates, breakables) is a wall. A "trap" is a cell he can reach from the start but from
 * which no such route leads back to the start.
 */
export interface Trap {
  tx: number;
  ty: number;
}

export function oneWayTraps(level: Level): Trap[] {
  const { width, height, tiles } = level;
  const open = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const k = tiles[y]![x];
    if (k === null || k === undefined) return true;
    const p = TILE_PROPS[k];
    return !p.solid && !p.hazard;
  };
  const oneWay = (x: number, y: number) => {
    const k = tiles[y]?.[x];
    return k != null && TILE_PROPS[k].oneWay;
  };
  const id = (x: number, y: number) => y * width + x;
  const edges = (x: number, y: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    if (open(x - 1, y)) out.push([x - 1, y]);
    if (open(x + 1, y)) out.push([x + 1, y]);
    if (open(x, y - 1)) out.push([x, y - 1]);
    if (open(x, y + 1) && !oneWay(x, y + 1)) out.push([x, y + 1]);
    return out;
  };
  const { tx: sx, ty: sy } = level.playerStart;
  const forward = new Set<number>([id(sx, sy)]);
  const reverse = new Map<number, number[]>();
  const queue: Array<[number, number]> = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.pop()!;
    for (const [nx, ny] of edges(x, y)) {
      const list = reverse.get(id(nx, ny)) ?? [];
      list.push(id(x, y));
      reverse.set(id(nx, ny), list);
      if (forward.has(id(nx, ny))) continue;
      forward.add(id(nx, ny));
      queue.push([nx, ny]);
    }
  }
  // Cells that can get back to the start: walk the reverse edges from it.
  const back = new Set<number>([id(sx, sy)]);
  const stack = [id(sx, sy)];
  while (stack.length) {
    for (const p of reverse.get(stack.pop()!) ?? []) {
      if (back.has(p)) continue;
      back.add(p);
      stack.push(p);
    }
  }
  const traps: Trap[] = [];
  for (const c of forward) if (!back.has(c)) traps.push({ tx: c % width, ty: Math.floor(c / width) });
  return traps.sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}
