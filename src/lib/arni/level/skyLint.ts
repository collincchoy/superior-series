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

/** Minions that walk (or charge) along the ground, and how many tiles away on the start's floor they could reach Arni within ~5-10 s of his standing still. */
const WALKER_TILES: Partial<Record<string, number>> = {
  bunchling: 10, // 90 px/s for 5 s, plus its panic dashes
  kid: 10,
  peelback: 8, // sees 7 tiles and charges
  billyRam: 8,
  bruiser: 8, // 50 px/s: about 8 tiles in 10 s of idling
  mush: 4,
  frostling: 5,
  fainter: 3,
  puffnana: 4,
};

/**
 * Walking minions that could get to Arni within about 5 s of his idling at the
 * start. A walker placed in the air is judged from where it lands. Flagged: a
 * walker on the start's floor row within its reach (unbroken ground between);
 * any walker penned on that floor by walls at both ends (it patrols into him
 * whatever the distance); and a walker on a ledge or cloud above that can drop
 * onto the start floor, straight off an edge or by chained drops (cloud to
 * cloud: walkers don't see ledge ends, so each ledge's edge lets it fall to the
 * next). Empty = a player who waits after the level loads isn't hurt.
 */
export function walkersNearStart(level: Level): { kind: string; tx: number; ty: number }[] {
  const out: { kind: string; tx: number; ty: number }[] = [];
  const start = level.playerStart;
  const tileAt = (tx: number, ty: number) => level.tiles[ty]?.[tx];
  const solidAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].solid;
  };
  const standableAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].standable;
  };
  const floored = (tx: number): boolean => standableAt(tx, start.ty + 1);
  const wall = (tx: number): boolean => solidAt(tx, start.ty);
  // The start floor: the run of floored, wall-free cells around the start.
  let lo = start.tx;
  let hi = start.tx;
  while (floored(lo - 1) && !wall(lo - 1)) lo--;
  while (floored(hi + 1) && !wall(hi + 1)) hi++;
  const penned = wall(lo - 1) && wall(hi + 1);
  const onStartFloor = (tx: number): boolean => tx >= lo && tx <= hi;
  /** Where a walker dropped into cell (tx, ty) comes to rest: the first cell on the way down with ground below it, or -1 if it is lost (a wall, or off the level). */
  const landing = (tx: number, ty: number): number => {
    for (let y = ty; y < level.height; y++) {
      if (solidAt(tx, y)) return -1;
      if (standableAt(tx, y + 1)) return y;
    }
    return -1;
  };
  /** Can a walker standing at (tx, ty) get onto the start floor by dropping off ledges? */
  const dropsToStart = (tx: number, ty: number): boolean => {
    const seen: Record<string, true> = {};
    const queue = [{ tx, ty }];
    while (queue.length > 0) {
      const at = queue.pop() as { tx: number; ty: number };
      let a = at.tx;
      let b = at.tx;
      while (standableAt(a - 1, at.ty + 1) && !solidAt(a - 1, at.ty)) a--;
      while (standableAt(b + 1, at.ty + 1) && !solidAt(b + 1, at.ty)) b++;
      const key = `${at.ty}:${a}`;
      if (seen[key]) continue;
      seen[key] = true;
      // Dropping off an end (up to two cells out) falls to the next ledge or floor.
      for (const c of [a - 2, a - 1, b + 1, b + 2]) {
        if (solidAt(c, at.ty) || standableAt(c, at.ty + 1)) continue;
        const land = landing(c, at.ty);
        if (land < 0 || land > start.ty) continue;
        if (land === start.ty) {
          if (onStartFloor(c)) return true;
          continue;
        }
        queue.push({ tx: c, ty: land });
      }
    }
    return false;
  };
  for (const s of level.spawns) {
    const reach = WALKER_TILES[s.kind];
    if (reach === undefined) continue;
    const ty = landing(s.tx, s.ty);
    if (ty < 0) continue;
    if (ty === start.ty) {
      if (penned && onStartFloor(s.tx)) {
        out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
        continue;
      }
      if (Math.abs(s.tx - start.tx) > reach) continue;
      let connected = true;
      for (let tx = Math.min(s.tx, start.tx); tx <= Math.max(s.tx, start.tx); tx++) if (!floored(tx)) connected = false;
      if (connected) out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
    } else if (ty < start.ty && dropsToStart(s.tx, ty)) {
      out.push({ kind: s.kind, tx: s.tx, ty: s.ty });
    }
  }
  return out;
}

/** Foes that charge in a line once they see Arni, and how many tiles away they see him (enemyAi.ts `sightTiles`). */
const CHARGERS: Partial<Record<string, number>> = { peelback: 7, billyRam: 8 };

/**
 * Charging foes with a charge line onto the start or a checkpoint: on the spot's floor row (a foe placed in
 * the air is judged from where it lands), within its sight range, with unbroken floor and no wall between.
 * Arni who respawns (1.2 s of grace) or idles at the start is hit by the charge. Empty = no such foe.
 */
export function chargersNearSpots(level: Level): { kind: string; tx: number; ty: number; at: string }[] {
  const out: { kind: string; tx: number; ty: number; at: string }[] = [];
  const tileAt = (tx: number, ty: number) => level.tiles[ty]?.[tx];
  const solidAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].solid;
  };
  const standableAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].standable;
  };
  const spots = [{ ...level.playerStart, name: "start" }, ...level.spawns.filter((s) => s.kind === "checkpoint").map((s) => ({ tx: s.tx, ty: s.ty, name: "checkpoint" }))];
  for (const f of level.spawns) {
    const sight = CHARGERS[f.kind];
    if (sight === undefined) continue;
    let ty = f.ty;
    while (ty < level.height && !standableAt(f.tx, ty + 1)) ty++;
    if (ty >= level.height) continue;
    for (const sp of spots) {
      if (sp.ty !== ty || Math.abs(sp.tx - f.tx) > sight) continue;
      let line = true;
      for (let tx = Math.min(sp.tx, f.tx); tx <= Math.max(sp.tx, f.tx); tx++) if (!standableAt(tx, ty + 1) || solidAt(tx, ty)) line = false;
      if (line) out.push({ kind: f.kind, tx: f.tx, ty: f.ty, at: `${sp.name} ${sp.tx},${sp.ty}` });
    }
  }
  return out;
}
