/**
 * Level lints for World 5 (Arni 2 preview only): pure checks over a parsed
 * level that the Sky levels' tests run. They live beside reachability.ts and
 * share its spirit: a deliberately simple model that catches the usual mistakes.
 */
import { TILE_SIZE as T } from "../constants.js";
import { AI } from "../enemyAi.js";
import { TILE_PROPS, type TileKind } from "./legend.js";
import type { Level } from "./parseLevel.js";

/** Blocks Mega Arni smashes by running into them: a level with his amber must not need them. */
const SMASHED: readonly TileKind[] = ["crate", "boulder", "crumble"];

/** The level with every block Mega Arni could smash cleared away (the rest is unchanged). */
export function withoutBreakables(level: Level): Level {
  return { ...level, tiles: level.tiles.map((row) => row.map((k) => (k !== null && SMASHED.indexOf(k) >= 0 ? null : k))) };
}

/** Does the level hold a Mega Arni amber? */
export function hasMegaAmber(level: Level): boolean {
  return Object.keys(level.amberContents).some((at) => level.amberContents[at] === "mega");
}

/**
 * Tiles in the way of a Bananacopter's wave: it bobs `bobPx` above and below
 * where it was placed and patrols `rangeTiles` either side, so the rows its
 * wave covers, plus one clear tile above and one below, must hold nothing solid
 * or one-way along its patrol. A solid wall in the wave itself just turns it
 * round (it patrols up to that wall and no further), so the scan stops there.
 * Empty = every copter has room.
 */
export function copterClearance(level: Level): { tx: number; ty: number }[] {
  const out: { tx: number; ty: number }[] = [];
  const A = AI.bananacopter;
  const blocks = (tx: number, ty: number): boolean => {
    const kind = level.tiles[ty]?.[tx];
    if (kind === null || kind === undefined) return false;
    const p = TILE_PROPS[kind];
    return p.solid || p.oneWay;
  };
  for (const s of level.spawns) {
    if (s.kind !== "bananacopter") continue;
    // The rows the wave covers, and one clear tile above and below them.
    const top = Math.floor((s.ty * T - A.bobPx) / T);
    const bottom = Math.ceil(((s.ty + 1) * T + A.bobPx) / T) - 1;
    const rows: number[] = [];
    for (let ty = top - 1; ty <= bottom + 1; ty++) if (ty >= 0 && ty < level.height) rows.push(ty);
    for (const dir of [-1, 1]) {
      for (let step = dir === -1 ? 0 : 1; step <= A.rangeTiles; step++) {
        const tx = s.tx + dir * step;
        if (tx < 0 || tx >= level.width) break;
        const isWall = (ty: number): boolean => {
          const kind = level.tiles[ty]?.[tx];
          return kind !== null && kind !== undefined && TILE_PROPS[kind].solid;
        };
        let wall = false;
        for (let ty = Math.max(0, top); ty <= Math.min(level.height - 1, bottom); ty++) if (isWall(ty)) wall = true;
        if (wall) break;
        for (const ty of rows) if (blocks(tx, ty)) out.push({ tx, ty });
      }
    }
  }
  return out;
}
