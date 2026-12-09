/**
 * Sequence-break audit for the ground-pound slam (Milestone 7.5, B2).
 *
 * Before B2, only the pound power-up could break a block from above. Now anyone can. A level that
 * sealed a pocket (an egg, a secret, a shortcut) under a crate or boulder you could only reach
 * from above, or an amber you could only reach from above, now opens early.
 *
 * The model is deliberately plain, on the tile grid like reachability.ts (it ignores jump heights):
 *  - `walk`: open air connected to the player start (open gates and doors count as open).
 *  - A crate or boulder is whip-breakable when a cell beside it (same row, or the row of Arni's
 *    feet if he stands lower) is in the region. It is slam-breakable when the cell above it is too.
 *  - Breaking opens its cell into the region; repeat until nothing changes. `whipOnly` is that closure
 *    with the whip alone; `withSlam` adds the slam. What `withSlam` gains is what the slam opens early.
 *  - An amber is slam-only when its top is in the region but it can't be whipped from the side or
 *    bonked from below (a cell under it, within a jump, in the region).
 */
import type { Level } from "./parseLevel.js";
import { TILE_PROPS, type TileKind } from "./legend.js";

export interface SlamFinding {
  /** What the slam newly gets at: an egg, coin or other spawn in a pocket it opens, an amber it can crack, or the pocket itself. */
  what: string;
  tx: number;
  ty: number;
}

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** Open for Arni to be in (open gates and doors count as open: the model doesn't play the switches). */
function isOpen(kind: TileKind | null): boolean {
  return kind === null || !TILE_PROPS[kind].solid || kind === "switchGate" || kind === "lockedDoor";
}

const isBreakable = (kind: TileKind | null): boolean => kind !== null && TILE_PROPS[kind].breakable;

function flood(level: Level, region: Set<string>, from: { tx: number; ty: number }): void {
  const stack = [from];
  while (stack.length) {
    const c = stack.pop()!;
    const k = key(c.tx, c.ty);
    if (region.has(k)) continue;
    if (c.tx < 0 || c.ty < 0 || c.tx >= level.width || c.ty >= level.height) continue;
    if (!isOpen(level.tiles[c.ty][c.tx])) continue;
    region.add(k);
    stack.push({ tx: c.tx + 1, ty: c.ty }, { tx: c.tx - 1, ty: c.ty }, { tx: c.tx, ty: c.ty + 1 }, { tx: c.tx, ty: c.ty - 1 });
  }
}

/** The cells Arni reaches by air from the start once every breakable the allowed moves can get at is gone. */
function closure(level: Level, slam: boolean): Set<string> {
  const region = new Set<string>();
  flood(level, region, level.playerStart);
  const broken = new Set<string>();
  for (let again = true; again; ) {
    again = false;
    for (let ty = 0; ty < level.height; ty++)
      for (let tx = 0; tx < level.width; tx++) {
        const k = key(tx, ty);
        if (broken.has(k) || !isBreakable(level.tiles[ty][tx])) continue;
        const side = region.has(key(tx - 1, ty)) || region.has(key(tx + 1, ty)) || region.has(key(tx - 1, ty + 1)) || region.has(key(tx + 1, ty + 1));
        const above = slam && region.has(key(tx, ty - 1));
        if (!side && !above) continue;
        broken.add(k);
        region.add(k);
        flood(level, region, { tx: tx - 1, ty });
        flood(level, region, { tx: tx + 1, ty });
        flood(level, region, { tx, ty: ty + 1 });
        flood(level, region, { tx, ty: ty - 1 });
        again = true;
      }
  }
  return region;
}

/** Spawns and amber the slam gets at that the whip and jumps alone didn't. Empty = nothing opens early. */
export function slamOpens(level: Level): SlamFinding[] {
  const whip = closure(level, false);
  const slam = closure(level, true);
  const out: SlamFinding[] = [];
  for (const s of level.spawns) {
    if (slam.has(key(s.tx, s.ty)) && !whip.has(key(s.tx, s.ty))) out.push({ what: s.kind, tx: s.tx, ty: s.ty });
  }
  level.tiles.forEach((row, ty) =>
    row.forEach((kind, tx) => {
      if (kind !== "amber") return;
      if (!slam.has(key(tx, ty - 1))) return;
      const bonked = [1, 2, 3, 4].some((d) => whip.has(key(tx, ty + d)));
      const side = whip.has(key(tx - 1, ty)) || whip.has(key(tx + 1, ty)) || whip.has(key(tx - 1, ty + 1)) || whip.has(key(tx + 1, ty + 1));
      if (!bonked && !side) out.push({ what: `amber(${level.amberContents[key(tx, ty)] ?? "coins"})`, tx, ty });
    }),
  );
  // A newly opened pocket with nothing in it is still a shortcut: report the cells that join the main area.
  return out.sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}
