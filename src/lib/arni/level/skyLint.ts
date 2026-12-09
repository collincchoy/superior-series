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

/** Minions that walk (or charge) along the ground, and how many tiles away on the start's floor they could reach Arni within ~5 s of his standing still. */
const WALKER_TILES: Partial<Record<string, number>> = {
  bunchling: 10, // 90 px/s for 5 s, plus its panic dashes
  kid: 10,
  peelback: 8, // sees 7 tiles and charges
  billyRam: 8,
  bruiser: 4,
  mush: 4,
  frostling: 5,
  fainter: 3,
  puffnana: 4,
};

/**
 * Walking minions that could get to Arni within about 5 s of his idling at the
 * start. Flagged: a walker on the start's floor row within its reach (unbroken
 * ground between); any walker penned on that floor by walls at both ends (it
 * patrols into him whatever the distance); and a walker on a ledge or cloud
 * above whose edge overhangs the start floor (walkers don't see ledge ends, so
 * it drops onto the floor). Empty = a player who waits after the level loads
 * isn't hurt.
 */
export function walkersNearStart(level: Level): { kind: string; tx: number; ty: number }[] {
  const out: { kind: string; tx: number; ty: number }[] = [];
  const start = level.playerStart;
  const tileAt = (tx: number, ty: number) => level.tiles[ty]?.[tx];
  const floored = (tx: number): boolean => {
    const below = tileAt(tx, start.ty + 1);
    return below !== null && below !== undefined && TILE_PROPS[below].standable;
  };
  const wall = (tx: number): boolean => {
    const t = tileAt(tx, start.ty);
    return t !== null && t !== undefined && TILE_PROPS[t].solid;
  };
  // The start floor: the run of floored, wall-free cells around the start.
  let lo = start.tx;
  let hi = start.tx;
  while (floored(lo - 1) && !wall(lo - 1)) lo--;
  while (floored(hi + 1) && !wall(hi + 1)) hi++;
  const penned = wall(lo - 1) && wall(hi + 1);
  const onStartFloor = (tx: number): boolean => tx >= lo && tx <= hi;
  for (const s of level.spawns) {
    const reach = WALKER_TILES[s.kind];
    if (reach === undefined) continue;
    if (s.ty === start.ty) {
      if (penned && onStartFloor(s.tx)) {
        out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
        continue;
      }
      if (Math.abs(s.tx - start.tx) > reach) continue;
      let connected = true;
      for (let tx = Math.min(s.tx, start.tx); tx <= Math.max(s.tx, start.tx); tx++) if (!floored(tx)) connected = false;
      if (connected) out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
    } else if (s.ty < start.ty) {
      const standable = (tx: number): boolean => {
        const b = tileAt(tx, s.ty + 1);
        return b !== null && b !== undefined && TILE_PROPS[b].standable;
      };
      if (!standable(s.tx)) continue;
      let a = s.tx;
      let b = s.tx;
      while (standable(a - 1)) a--;
      while (standable(b + 1)) b++;
      // Dropping off an end (up to two cells out) must land on the start floor with nothing solid in the way.
      const clearFall = (c: number): boolean => {
        for (let y = s.ty + 1; y <= start.ty; y++) {
          const t = tileAt(c, y);
          if (t !== null && t !== undefined && TILE_PROPS[t].solid) return false;
        }
        return true;
      };
      const drops = [a - 2, a - 1, b + 1, b + 2].some((c) => onStartFloor(c) && clearFall(c));
      if (drops) out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
    }
  }
  return out;
}
