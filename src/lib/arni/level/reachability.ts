/**
 * Level-design lint: can Arni actually get to everything we placed?
 *
 * A deliberately simple model on the tile grid — it ignores walls between
 * two spots, so it can say "reachable" too generously, but it reliably
 * catches the common mistake of putting things too high or too far.
 * Numbers are derived from TUNING so retuning the jump re-checks levels.
 */
import { TILE_SIZE } from "../constants.js";
import { PLATFORM } from "../platforms.js";
import { bodyFor } from "../player.js";
import { TUNING as T } from "../tuning.js";
import { NEW_POWERS, POWER } from "../powerups.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";

export interface JumpReach {
  /** Tiles Arni can climb with a normal jump. */
  rise: number;
  /** Tiles Arni can climb with a fully charged crouch jump. */
  chargedRise: number;
  /** Horizontal tiles covered in one level jump. */
  across: number;
  /** Rows above the standing row where a pickup can still be grabbed mid-jump. */
  grabRise: number;
  /** Rows above the standing row where a block can be bonked from below. */
  bonkRise: number;
  /** Tiles a bounce mushroom launches Arni. */
  springRise: number;
}

export function jumpReach(): JumpReach {
  const h = (v: number) => (v * v) / (2 * T.gravity);
  const jumpH = h(T.jumpVelocity);
  const tUp = T.jumpVelocity / T.gravity;
  const tDown = Math.sqrt((2 * jumpH) / (T.gravity * T.fallGravityMult));
  const reachH = jumpH + bodyFor("stand").height;
  return {
    rise: Math.floor(jumpH / TILE_SIZE),
    chargedRise: Math.floor(h(T.chargedJumpVelocity) / TILE_SIZE),
    across: Math.floor((T.runSpeed * (tUp + tDown)) / TILE_SIZE),
    grabRise: Math.floor(reachH / TILE_SIZE - 0.5),
    bonkRise: Math.floor(reachH / TILE_SIZE),
    springRise: Math.floor(h(T.springVelocity) / TILE_SIZE),
  };
}

/**
 * Cells Arni can stand in while riding a moving platform, anywhere along
 * its path. The slab's top is the top of its spawn cell, so riders stand
 * in the row above.
 */
function platformCells(level: Level): { tx: number; ty: number }[] {
  const cells: { tx: number; ty: number }[] = [];
  for (const s of level.spawns) {
    if (s.kind === "platformH") {
      for (let tx = s.tx; tx < s.tx + PLATFORM.widthTiles + PLATFORM.rangeTiles; tx++) cells.push({ tx, ty: s.ty - 1 });
    } else if (s.kind === "platformV") {
      for (let ty = s.ty - 1; ty >= s.ty - 1 - PLATFORM.rangeTiles; ty--)
        for (let tx = s.tx; tx < s.tx + PLATFORM.widthTiles; tx++) cells.push({ tx, ty });
    }
  }
  return cells.filter((c) => c.ty >= 0 && c.tx >= 0 && c.tx < level.width);
}

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** An empty cell with something standable directly below. */
function isStandable(level: Level, tx: number, ty: number): boolean {
  if (ty < 0 || ty + 1 >= level.height) return false;
  if (level.tiles[ty][tx] !== null) return false;
  const below = level.tiles[ty + 1][tx];
  return below !== null && TILE_PROPS[below].standable;
}

// ── Arni 2 movement powers ─────────────────────────────────────────
//
// An amber Arni can reach unlocks its power for the whole level (they last
// until the end of it: powerups.lastsWholeLevel), and the powers change the
// jump rules below. Dig claws aren't modelled: the model already ignores walls.

/** A movement power that changes where Arni can go. */
export type Ability = (typeof NEW_POWERS)[number];

/** Tiles gained sideways per tile of drop while gliding. */
const GLIDE_RATIO = T.runSpeed / T.glideFallSpeed;
/** Tiles one tank of jet fuel lifts Arni (a bit under the ideal, for the speed-up at the start). */
const JET_RISE = Math.floor((POWER.jetFuelMs / 1000) * T.jetMaxRise * 0.8 / TILE_SIZE);

/** A real block the claws can hold: solid, not a hazard. */
function climbable(level: Level, tx: number, ty: number): boolean {
  if (tx < 0 || tx >= level.width) return false;
  const kind = level.tiles[ty]?.[tx];
  return !!kind && TILE_PROPS[kind].solid && !TILE_PROPS[kind].hazard;
}

/** Tiles a wall kick lifts Arni (claws): hanging on a wall he can't crouch-charge a jump. */
const KICK_RISE = Math.floor((T.wallKickY * T.wallKickY) / (2 * T.gravity) / TILE_SIZE);

/** Claws: open cells right beside a climbable wall, where Arni can hang. */
function hangCells(level: Level): { tx: number; ty: number }[] {
  const out: { tx: number; ty: number }[] = [];
  for (let ty = 0; ty < level.height; ty++)
    for (let tx = 0; tx < level.width; tx++) {
      const kind = level.tiles[ty][tx];
      if (kind !== null && TILE_PROPS[kind].solid) continue;
      if (climbable(level, tx - 1, ty) || climbable(level, tx + 1, ty)) out.push({ tx, ty });
    }
  return out;
}

/** Standable cells Arni can get to from the player start, as "tx,ty" keys (with these powers). */
export function reachableCells(level: Level, reach: JumpReach, abilities: ReadonlySet<string> = new Set()): Set<string> {
  const wings = abilities.has("wings");
  const jet = abilities.has("jetpack");
  const spotMap = new Map<string, { tx: number; ty: number }>();
  for (let ty = 0; ty < level.height; ty++)
    for (let tx = 0; tx < level.width; tx++)
      if (isStandable(level, tx, ty)) spotMap.set(key(tx, ty), { tx, ty });
  for (const c of platformCells(level)) spotMap.set(key(c.tx, c.ty), c);
  // Cells Arni can only hang in (not stand in): moves from there are wall kicks.
  const hangOnly = new Set<string>();
  if (abilities.has("claws"))
    for (const c of hangCells(level)) {
      const k = key(c.tx, c.ty);
      if (spotMap.has(k)) continue;
      spotMap.set(k, c);
      hangOnly.add(k);
    }
  const spots = [...spotMap.values()];

  const onSpring = (c: { tx: number; ty: number }) => level.tiles[c.ty + 1]?.[c.tx] === "bounce";

  const start = level.playerStart;
  const seen = new Set([key(start.tx, start.ty)]);
  const queue = [start];
  while (queue.length) {
    const a = queue.shift()!;
    // From a wall: only a kick, and no fresh tank (the jet pack refills on the ground).
    const onWall = hangOnly.has(key(a.tx, a.ty));
    const fuel = jet && !onWall;
    let maxRise = onWall ? KICK_RISE : onSpring(a) ? Math.max(reach.springRise, reach.chargedRise) : reach.chargedRise;
    if (fuel) maxRise = Math.max(maxRise, JET_RISE);
    const across = reach.across + (fuel ? JET_RISE : 0);
    const hop = onWall ? Math.min(reach.rise, KICK_RISE) : reach.rise;
    for (const b of spots) {
      const k = key(b.tx, b.ty);
      if (seen.has(k)) continue;
      const dx = Math.abs(b.tx - a.tx);
      const rise = a.ty - b.ty;
      // Wings: jump, then glide down the drop (plus the jump's own height).
      const glide = wings && rise <= 0 ? Math.floor((hop - rise) * GLIDE_RATIO) : 0;
      const ok =
        rise > 0
          ? rise <= maxRise && dx <= across
          : dx <= across - rise + glide;
      if (ok) {
        seen.add(k);
        queue.push(b);
      }
    }
  }
  return seen;
}

export interface Unreachable {
  what: string;
  tx: number;
  ty: number;
}

function cellList(cells: Set<string>): { tx: number; ty: number }[] {
  return [...cells].map((k) => {
    const [tx, ty] = k.split(",").map(Number);
    return { tx, ty };
  });
}

/** Can a block at (tx, ty) be bonked from below from one of these cells? */
function bonkableFrom(reachable: { tx: number; ty: number }[], reach: JumpReach, tx: number, ty: number): boolean {
  return reachable.some((r) => r.tx === tx && r.ty - ty >= 1 && r.ty - ty <= reach.bonkRise);
}

/**
 * The movement powers Arni can pick up in this level: start with none,
 * add the power of every amber he can reach, and repeat until nothing new
 * turns up (a power can open the way to the next amber).
 */
export function abilitiesInReach(level: Level, reach: JumpReach): Set<Ability> {
  const movement = NEW_POWERS as readonly string[];
  const have = new Set<Ability>();
  for (;;) {
    const reachable = cellList(reachableCells(level, reach, have));
    let added = false;
    for (const at of Object.keys(level.amberContents)) {
      const power = level.amberContents[at];
      if (movement.indexOf(power) < 0 || have.has(power as Ability)) continue;
      const [tx, ty] = at.split(",").map(Number);
      if (!bonkableFrom(reachable, reach, tx, ty)) continue;
      have.add(power as Ability);
      added = true;
    }
    if (!added) return have;
  }
}

/** Everything placed in the level that Arni can't get to (using the powers he can find there). Empty = all good. */
export function unreachableThings(level: Level, reach: JumpReach): Unreachable[] {
  const cells = reachableCells(level, reach, abilitiesInReach(level, reach));
  const reachable = cellList(cells);

  const grabbable = (tx: number, ty: number) =>
    reachable.some(
      (r) => Math.abs(r.tx - tx) <= 2 && r.ty - ty >= 0 && r.ty - ty <= reach.grabRise,
    );
  const bonkable = (tx: number, ty: number) => bonkableFrom(reachable, reach, tx, ty);

  const out: Unreachable[] = [];
  for (const s of level.spawns) {
    if (s.kind === "platformH" || s.kind === "platformV" || s.kind === "gate" || s.kind === "icicle") continue; // gadgets and hazards, not goals
    const ok =
      s.kind === "coin" || !isStandable(level, s.tx, s.ty)
        ? grabbable(s.tx, s.ty)
        : cells.has(key(s.tx, s.ty));
    if (!ok) out.push({ what: s.kind, tx: s.tx, ty: s.ty });
  }
  level.tiles.forEach((row, ty) =>
    row.forEach((kind, tx) => {
      if (kind === "amber" && !bonkable(tx, ty)) out.push({ what: "amber", tx, ty });
    }),
  );
  return out.sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}
