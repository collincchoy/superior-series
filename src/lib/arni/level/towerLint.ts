/**
 * A stricter route lint for stacked-floor key levels (Storm Tower; Arni 2
 * preview only). reachability.ts ignores walls, ceilings and doors ("a charged
 * jump reaches through a one-tile floor"), so it can't tell whether a key can
 * be fetched before the door it opens. This one is deliberately cautious: only
 * plain jumps (a rise of 2, a gap of 3), a swept box that must hold no solid
 * tile, doors as solid blocks until a key opens them, bobbing islands at rest,
 * and updraft columns (whose lift is checked separately by updraftLint.ts)
 * as a way from the bottom of a column to the ledge beside its top.
 */
import { TILE_SIZE as T } from "../constants.js";
import { ISLAND } from "../sky.js";
import { windZones } from "../wind.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";

const key = (tx: number, ty: number) => `${tx},${ty}`;
const RISE = 2;
const ACROSS = 3;

interface Spot {
  tx: number;
  ty: number;
}

function spotsOf(level: Level): Spot[] {
  const spots = new Map<string, Spot>();
  const solidAt = (tx: number, ty: number) => {
    const k = level.tiles[ty]?.[tx];
    return !!k && TILE_PROPS[k].solid;
  };
  for (let ty = 0; ty + 1 < level.height; ty++)
    for (let tx = 0; tx < level.width; tx++) {
      if (solidAt(tx, ty)) continue;
      const below = level.tiles[ty + 1][tx];
      if (below !== null && TILE_PROPS[below].standable) spots.set(key(tx, ty), { tx, ty });
    }
  for (const s of level.spawns)
    if (s.kind === "island") for (let tx = s.tx; tx < s.tx + ISLAND.widthTiles; tx++) spots.set(key(tx, s.ty - 1), { tx, ty: s.ty - 1 });
  return [...spots.values()];
}

/** Cells reachable from the start with the level's tiles as given (doors shut), by cautious jumps and updraft columns. */
export function cautiousReach(level: Level): Set<string> {
  const spots = spotsOf(level);
  const solidAt = (tx: number, ty: number) => {
    const k = level.tiles[ty]?.[tx];
    return !!k && TILE_PROPS[k].solid;
  };
  // The swept box between two spots must hold no solid tile, apart from what each one stands on (a balloon or
  // a slab under the landing spot is the floor, not in the way): in each end's own column only down to its own row.
  const free = (a: Spot, b: Spot): boolean => {
    const top = Math.min(a.ty, b.ty) - 1;
    const bottom = Math.max(a.ty, b.ty);
    for (let tx = Math.min(a.tx, b.tx); tx <= Math.max(a.tx, b.tx); tx++) {
      const last = a.tx === b.tx ? bottom : tx === a.tx ? a.ty : tx === b.tx ? b.ty : bottom;
      for (let ty = top; ty <= last; ty++) if (solidAt(tx, ty)) return false;
    }
    return true;
  };
  // Updraft columns: from a spot at the bottom of a column to the ledge spot beside its top.
  const lifts = new Map<string, Spot[]>();
  for (const z of windZones(level)) {
    if (z.dir !== "up") continue;
    const top = z.top / T;
    const bottom = z.bottom / T - 1;
    const x0 = z.left / T;
    const x1 = z.right / T - 1;
    const ledges = spots.filter((s) => (s.tx === x0 - 1 || s.tx === x1 + 1) && s.ty >= top - 1 && s.ty <= top);
    for (const s of spots) if (s.ty === bottom && s.tx >= x0 && s.tx <= x1) lifts.set(key(s.tx, s.ty), ledges);
  }
  const start = { tx: level.playerStart.tx, ty: level.playerStart.ty };
  const seen = new Set<string>([key(start.tx, start.ty)]);
  const queue: Spot[] = [start];
  while (queue.length) {
    const a = queue.shift()!;
    for (const b of lifts.get(key(a.tx, a.ty)) ?? []) {
      if (!seen.has(key(b.tx, b.ty))) {
        seen.add(key(b.tx, b.ty));
        queue.push(b);
      }
    }
    for (const b of spots) {
      if (seen.has(key(b.tx, b.ty))) continue;
      const rise = a.ty - b.ty;
      const dx = Math.abs(a.tx - b.tx);
      if (rise > RISE || dx > Math.min(6, ACROSS + Math.max(0, -rise))) continue;
      if (!free(a, b)) continue;
      seen.add(key(b.tx, b.ty));
      queue.push(b);
    }
  }
  return seen;
}

/**
 * Can Arni reach something that flips the switch gates? A whip switch (`S`): a spot within two tiles beside it
 * or one under it. A pound plate (`_`): the spot straight above it, where a slam lands.
 */
function triggerInReach(level: Level, reach: ReadonlySet<string>): boolean {
  for (const s of level.spawns) {
    if (s.kind !== "switch") continue;
    for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy <= 1; dy++) if (reach.has(key(s.tx + dx, s.ty + dy))) return true;
  }
  for (let ty = 1; ty < level.height; ty++)
    for (let tx = 0; tx < level.width; tx++) {
      if (level.tiles[ty][tx] !== "poundSwitch" || !reach.has(key(tx, ty - 1))) continue;
      // the base slam needs 1.5 tiles of air under his feet: two clear rows over the plate
      const clear = (y: number) => {
        const k = level.tiles[y]?.[tx];
        return y >= 0 && (k === null || k === undefined || !TILE_PROPS[k].solid);
      };
      if (clear(ty - 1) && clear(ty - 2)) return true;
    }
  return false;
}

/** Why the level's keys, doors and switch gates can't be worked through in turn (empty = fine): every locked tile is opened, and the nest is reached. */
export function keyRouteProblems(level: Level): string[] {
  const keys = level.spawns.filter((s) => s.kind === "key");
  let tiles = level.tiles.map((r) => r.slice());
  const locked = () => {
    const out: Spot[] = [];
    tiles.forEach((row, ty) => row.forEach((k, tx) => k === "lockedDoor" && out.push({ tx, ty })));
    return out;
  };
  let opened = 0;
  let reach = cautiousReach({ ...level, tiles });
  let gatesOpen = false;
  for (let round = 0; round < 12; round++) {
    // One switch (a whipped switch, or a pound plate dropped onto from above) opens every switch gate at once.
    if (!gatesOpen && triggerInReach(level, reach) && tiles.some((row) => row.some((k) => k === "switchGate"))) {
      gatesOpen = true;
      tiles = tiles.map((r) => r.map((k) => (k === "switchGate" ? null : k)));
      reach = cautiousReach({ ...level, tiles });
      continue;
    }
    const have = keys.filter((k) => [0, 1, 2].some((dy) => [-1, 0, 1].some((dx) => reach.has(key(k.tx + dx, k.ty + dy))))).length;
    const touched = locked().filter((d) => [-1, 1].some((dx) => reach.has(key(d.tx + dx, d.ty))));
    if (have <= opened || !touched.length) break;
    const stack = new Set<string>();
    const walk = (tx: number, ty: number) => {
      if (stack.has(key(tx, ty)) || tiles[ty]?.[tx] !== "lockedDoor") return;
      stack.add(key(tx, ty));
      walk(tx, ty - 1);
      walk(tx, ty + 1);
    };
    walk(touched[0].tx, touched[0].ty);
    tiles = tiles.map((r) => r.slice());
    for (const c of stack) {
      const [x, y] = c.split(",").map(Number);
      tiles[y][x] = null;
    }
    opened++;
    reach = cautiousReach({ ...level, tiles });
  }
  const out: string[] = [];
  if (locked().length) out.push(`${locked().length} locked tiles are never opened (${opened} of ${keys.length} keys used)`);
  for (const n of level.spawns.filter((s) => s.kind === "nest")) if (!reach.has(key(n.tx, n.ty))) out.push(`the nest at ${n.tx},${n.ty} can't be reached`);
  return out;
}
