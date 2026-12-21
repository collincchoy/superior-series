/**
 * Level-design lint: can Arni actually get to everything we placed?
 *
 * A deliberately simple model on the tile grid — it ignores walls between
 * two spots, so it can say "reachable" too generously, but it reliably
 * catches the common mistake of putting things too high or too far.
 * Numbers are derived from TUNING so retuning the jump re-checks levels.
 */
import { TILE_SIZE } from "../constants.js";
import { findArenas, type Arena } from "../arena.js";
import { stageEntry } from "../bossStages.js";
import { isSolidTile } from "./collision.js";
import { PLATFORM } from "../platforms.js";
import { ISLAND } from "../sky.js";
import { SUNFLOWER } from "../droop.js";
import { bodyFor } from "../player.js";
import { BABY, SWIM, TUNING as T } from "../tuning.js";
import { NEW_POWERS, POWER } from "../powerups.js";
import { isEnemyKind } from "../combat.js";
import { FAINTED, GOAT_CLIMB_PX, GOAT_HEADROOM_PX, grazesOn } from "../goats.js";
import { TILE_PROPS, isSpringTile, type TileKind } from "./legend.js";
import type { Level } from "./parseLevel.js";
import { swirlLiftColumn } from "../swirl.js";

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
  /**
   * How much of a headwind's slowdown counts (default 1). A sure-footed goat kid's buddy halves a
   * headwind (0.5) but never a tailwind, so levels must stay reachable with it (never worse than 1).
   */
  headwind?: number;
}

export function jumpReach(baby = false): JumpReach {
  const gravity = baby ? BABY.gravity : T.gravity;
  const fallMult = baby ? BABY.fallGravityMult : T.fallGravityMult;
  const jumpV = baby ? BABY.jumpVelocity : T.jumpVelocity;
  const chargedV = baby ? BABY.chargedJumpVelocity : T.chargedJumpVelocity;
  const runSpeed = baby ? BABY.runSpeed : T.runSpeed;
  const h = (v: number) => (v * v) / (2 * gravity);
  const jumpH = h(jumpV);
  const tUp = jumpV / gravity;
  const tDown = Math.sqrt((2 * jumpH) / (gravity * fallMult));
  const reachH = jumpH + bodyFor("stand", baby).height;
  return {
    rise: Math.floor(jumpH / TILE_SIZE),
    chargedRise: Math.floor(h(chargedV) / TILE_SIZE),
    across: Math.floor((runSpeed * (tUp + tDown)) / TILE_SIZE),
    grabRise: Math.floor(reachH / TILE_SIZE - 0.5),
    bonkRise: Math.floor(reachH / TILE_SIZE),
    // Springs launch him exactly as high as Arni (player.ts scales them by the gravity ratio).
    springRise: Math.floor(((T.springVelocity * T.springVelocity) / (2 * T.gravity)) / TILE_SIZE),
  };
}

/**
 * Baby Arni's reach, as the level lint uses it past a mouse hole: every number
 * is the smaller of his and normal Arni's, so the model never promises him a
 * jump he can't make. His jump is as high as Arni's but he's shorter (a lower
 * grab and bonk), and his lazy arc carries him further across, which the
 * model doesn't count on.
 */
export function babyReach(normal: JumpReach = jumpReach()): JumpReach {
  const b = jumpReach(true);
  return {
    rise: Math.min(normal.rise, b.rise),
    chargedRise: Math.min(normal.chargedRise, b.chargedRise),
    across: Math.min(normal.across, b.across),
    grabRise: Math.min(normal.grabRise, b.grabRise),
    bonkRise: Math.min(normal.bonkRise, b.bonkRise),
    springRise: Math.min(normal.springRise, b.springRise),
    headwind: normal.headwind,
  };
}

/**
 * Cells Arni can stand in while riding a moving platform, anywhere along
 * its path (a bobbing island: only at rest). The slab's top is the top of its spawn cell, so riders stand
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
    } else if (s.kind === "island") {
      // A bobbing island (World 5) counts only at its rest position, the one place it always passes
      // through: its top is the top of its spawn cell, so riders stand in the row above.
      for (let tx = s.tx; tx < s.tx + ISLAND.widthTiles; tx++) cells.push({ tx, ty: s.ty - 1 });
    } else if (s.kind === "sunflower") {
      // A drooping sunflower is a one-way ledge Arni can stand on briefly and jump from (droop.ts): its head's
      // surface is the top of its spawn cell, so he stands in the row above. A chain must be hopped across.
      for (let tx = s.tx; tx < s.tx + SUNFLOWER.widthTiles; tx++) cells.push({ tx, ty: s.ty - 1 });
    }
  }
  return cells.filter((c) => c.ty >= 0 && c.tx >= 0 && c.tx < level.width);
}

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** Open air: an empty cell, or one the wind blows through (or a current flows through: it's just water). */
function isAir(kind: TileKind | null): boolean {
  return kind === null || TILE_PROPS[kind].wind !== null || TILE_PROPS[kind].current !== null;
}

/** An empty cell with something standable directly below. */
function isStandable(level: Level, tx: number, ty: number): boolean {
  if (ty < 0 || ty + 1 >= level.height) return false;
  if (!isAir(level.tiles[ty][tx])) return false;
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

/** Tiles gained sideways per tile of drop while gliding: his air speed (his run speed) over the glide's fall speed. */
export function glideRatio(baby = false): number {
  return (baby ? BABY.runSpeed : T.runSpeed) / T.glideFallSpeed;
}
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

// ── Wind (World 3, Sky) ────────────────────────────────────────────
//
// Modelled as a steady push (gusts only make Arni wait). An updraft column
// carries him to its top, and he leaves it like a jump from there. A side
// wind across a jump stretches it (tailwind) or shortens it (headwind).

/** The top cell of every updraft column, and the column's lowest row. */
function updrafts(level: Level): { tx: number; ty: number; bottom: number }[] {
  const out: { tx: number; ty: number; bottom: number }[] = [];
  const up = (tx: number, ty: number) => level.tiles[ty]?.[tx] === "windUp";
  for (let tx = 0; tx < level.width; tx++)
    for (let ty = 0; ty < level.height; ty++) {
      if (!up(tx, ty) || up(tx, ty - 1)) continue;
      let bottom = ty;
      while (up(tx, bottom + 1)) bottom++;
      out.push({ tx, ty, bottom });
    }
  return out;
}

/** -1 headwind, 1 tailwind or 0 for a jump between two cells (headwind wins if both). */
function windAlong(level: Level, reach: JumpReach, a: { tx: number; ty: number }, b: { tx: number; ty: number }): -1 | 0 | 1 {
  if (a.tx === b.tx) return 0;
  const way = b.tx > a.tx ? "right" : "left";
  let along: -1 | 0 | 1 = 0;
  const x0 = Math.min(a.tx, b.tx), x1 = Math.max(a.tx, b.tx);
  const y0 = Math.max(0, Math.min(a.ty, b.ty) - reach.rise), y1 = Math.max(a.ty, b.ty);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      const kind = level.tiles[ty]?.[tx];
      const w = kind ? TILE_PROPS[kind].wind : null;
      if (w === null || w === "up") continue;
      if (w !== way) return -1;
      along = 1;
    }
  return along;
}

// ── Fainting goats (Goat Keep) ─────────────────────────────────────
//
// Startled, a fainter topples into a low step (goats.ts FAINTED) where it
// stands (approximated at its spawn): on a floor, or grazing on brambles.
// It's only a step if Arni can get onto it (the rise to its cell plus the
// goat's own height, within his jump) and fit on its back under the ceiling.

/** Room over the goat's floor for Arni on its fainted back. */
function goatHeadroom(level: Level, tx: number, ty: number): boolean {
  const rows = Math.ceil(GOAT_HEADROOM_PX / TILE_SIZE);
  for (let y = ty; y > ty - rows && y >= 0; y--) {
    const kind = level.tiles[y][tx];
    if (kind !== null && TILE_PROPS[kind].solid) return false;
  }
  return true;
}

/** Cells ("tx,ty") of fainting goats that make a usable step. */
function goatStepCells(level: Level): Set<string> {
  const out = new Set<string>();
  for (const sp of level.spawns) {
    if (sp.kind !== "fainter") continue;
    const floor = level.tiles[sp.ty + 1]?.[sp.tx];
    const stands = (floor != null && TILE_PROPS[floor].standable) || grazesOn(floor);
    if (stands && goatHeadroom(level, sp.tx, sp.ty)) out.add(key(sp.tx, sp.ty));
  }
  return out;
}

// ── Mouse holes (Baby Arni) ────────────────────────────────────────
//
// A mouse hole is a wall cell only Baby Arni passes. The jump model ignores
// walls, so a sealed pocket behind a hole would look reachable from just
// across the wall. A cell counts as "behind a hole" (a hole room) when open
// cells connect it to the player start only through holes: flooding from the
// start with the holes closed doesn't reach it, flooding with them open does.
// Those cells are off limits to everything, jumps, grabs and bonks from
// normal cells included, until the baby pass has actually reached a hole
// beside the room.
//
// The baby pass starts only from the cells where a baby amber can be bonked
// (normal Arni has to get there first) and explores forward from there with
// babyReach (the smaller of his and Arni's every number) and his own glide
// (300 run speed), in the level with the holes open, so a one-way drop he
// can't climb back out of stays one-way. Other powers' numbers (the claws'
// kick, the jet tank) stay normal Arni's while he's a baby: they're the same
// or generous, and a swimming baby uses the hop-out numbers of the standing
// Arni. Swimming: the game counts a hole as dry (his centre in it is out of
// the water), so the model never lets him swim up or down through a hole.

function floodFromStart(level: Level, holesOpen: boolean): Set<string> {
  const out = new Set<string>();
  const open = (tx: number, ty: number) => {
    if (tx < 0 || tx >= level.width || ty < 0 || ty >= level.height) return false;
    const kind = level.tiles[ty][tx];
    return kind === null || !TILE_PROPS[kind].solid || (holesOpen && TILE_PROPS[kind].babyPass);
  };
  const stack = [{ tx: level.playerStart.tx, ty: level.playerStart.ty }];
  while (stack.length) {
    const c = stack.pop()!;
    const k = key(c.tx, c.ty);
    if (out.has(k) || !open(c.tx, c.ty)) continue;
    out.add(k);
    stack.push({ tx: c.tx + 1, ty: c.ty }, { tx: c.tx - 1, ty: c.ty }, { tx: c.tx, ty: c.ty + 1 }, { tx: c.tx, ty: c.ty - 1 });
  }
  return out;
}

/** Cells ("tx,ty") whose only way to the player start is through a mouse hole. Empty in a level without holes. */
export function holeOnlyCells(level: Level): Set<string> {
  if (!level.tiles.some((row) => row.some((k) => k !== null && TILE_PROPS[k].babyPass))) return new Set();
  const closed = floodFromStart(level, false);
  const out = new Set<string>();
  for (const k of floodFromStart(level, true)) if (!closed.has(k)) out.add(k);
  return out;
}

/** The level with every mouse hole open (Baby Arni's view of it). */
function withHolesOpen(level: Level): Level {
  return { ...level, tiles: level.tiles.map((row) => row.map((k) => (k !== null && TILE_PROPS[k].babyPass ? null : k))) };
}

const heightPx = (v: number) => (v * v) / (2 * T.gravity);

// ── Swimming (World 4, Lagoon) ─────────────────────────────────────
//
// Water is a line over open cells (water.ts), and the doggy-paddle can always
// rise, so with a surface row Arni swims to any open water cell connected to
// where he is, and gets out by a hop at the surface (SWIM.hopSpeed), from just
// under the head-out point, onto a spot at most this far above the line and
// no more than one column over. Fins change speed, not where he can go.

/** How far above the surface the feet of a standable spot can be, for a hop out to reach it (px). */
/** Rows of open air a swimmer needs over the line to rise out: his standing body (swimming forces the stand pose). */
const HOP_CLEARANCE_ROWS = Math.ceil(bodyFor("stand").height / TILE_SIZE);
const HOP_OUT_PX = heightPx(SWIM.hopSpeed) - bodyFor("stand").height * SWIM.surfaceFraction;

/** Open water cells connected to (tx, ty), below the surface row, as "tx,ty" keys. */
function waterBody(level: Level, surfaceRow: number, tx: number, ty: number, into: Set<string>, holes: ReadonlySet<string>): void {
  const open = (x: number, y: number) => {
    if (x < 0 || x >= level.width || y < surfaceRow || y >= level.height) return false;
    const kind = level.tiles[y][x];
    return kind === null || !TILE_PROPS[kind].solid;
  };
  const stack = [{ tx, ty }];
  while (stack.length) {
    const c = stack.pop()!;
    const k = key(c.tx, c.ty);
    if (into.has(k) || !open(c.tx, c.ty)) continue;
    into.add(k);
    // A hole is dry: a swimmer can't paddle up into it or out of it, only slip in and out sideways or sink down.
    const upOk = !holes.has(k) && !holes.has(key(c.tx, c.ty - 1));
    stack.push({ tx: c.tx + 1, ty: c.ty }, { tx: c.tx - 1, ty: c.ty }, { tx: c.tx, ty: c.ty + 1 });
    if (upOk) stack.push({ tx: c.tx, ty: c.ty - 1 });
  }
}

const parseKey = (k: string): { tx: number; ty: number } => {
  const [tx, ty] = k.split(",").map(Number);
  return { tx, ty };
};

/**
 * Standable cells Arni can get to from the player start, as "tx,ty" keys (with these powers).
 * With `baby`, the cells past mouse holes are in too (see the notes above).
 */
export function reachableCells(
  level: Level,
  reach: JumpReach,
  abilities: ReadonlySet<string> = new Set(),
  /** Water's surface row (the line along the top of that row), if the level has water: see the swimming notes above. */
  waterRow?: number,
): Set<string> {
  return reachableDetail(level, reach, abilities, waterRow).all;
}

/**
 * The cells ("tx,ty": the air cell he stands in, with a floor under it) normal Arni can stand in, with the powers he
 * can find in the level. The model has no height: see headroomLint.ts for the check that adds it.
 */
export function standCells(levelIn: Level, reach: JumpReach, waterRow?: number, opts: LintOptions = {}): Set<string> {
  const level = withDoorsOpen(levelIn);
  const abilities = abilitiesInReach(level, reach, waterRow, opts);
  const out = new Set<string>();
  for (const k of reachableDetail(level, reach, abilities, waterRow).normal) {
    const { tx, ty } = parseKey(k);
    if (isStandable(level, tx, ty)) out.add(k);
  }
  return out;
}

/** Where the hole rooms are: the cells only reachable through mouse holes, grouped by room, with the holes beside each. */
interface HoleRoom {
  cells: Set<string>;
  holes: string[];
}

const roomCache = new WeakMap<Level, { rooms: HoleRoom[]; holes: Set<string> }>();

function holeRooms(level: Level): { rooms: HoleRoom[]; holes: Set<string> } {
  const hit = roomCache.get(level);
  if (hit) return hit;
  const holes = new Set<string>();
  level.tiles.forEach((row, ty) =>
    row.forEach((k, tx) => {
      if (k !== null && TILE_PROPS[k].babyPass) holes.add(key(tx, ty));
    }),
  );
  const rooms: HoleRoom[] = [];
  const left = new Set<string>();
  for (const k of holeOnlyCells(level)) if (!holes.has(k)) left.add(k);
  while (left.size) {
    const first = left.values().next().value as string;
    const cells = new Set<string>();
    const near = new Set<string>();
    const stack = [first];
    while (stack.length) {
      const k = stack.pop()!;
      if (cells.has(k) || !left.has(k)) continue;
      cells.add(k);
      left.delete(k);
      const c = parseKey(k);
      for (const n of [key(c.tx + 1, c.ty), key(c.tx - 1, c.ty), key(c.tx, c.ty + 1), key(c.tx, c.ty - 1)]) {
        if (holes.has(n)) near.add(n);
        else stack.push(n);
      }
    }
    rooms.push({ cells, holes: [...near] });
  }
  const out = { rooms, holes };
  roomCache.set(level, out);
  return out;
}

/** Cells ("tx,ty") of every room only reachable through a mouse hole (the holes themselves aren't in it). */
export function holeRoomCells(level: Level): Set<string> {
  const out = new Set<string>();
  for (const r of holeRooms(level).rooms) for (const k of r.cells) out.add(k);
  return out;
}

/** Reachable cells, and which of them Arni gets to without turning into a baby. */
function reachableDetail(
  level: Level,
  reach: JumpReach,
  abilities: ReadonlySet<string>,
  waterRow: number | undefined,
): { all: Set<string>; normal: Set<string> } {
  const rest = new Set(abilities);
  rest.delete("baby");
  const normal = explore(level, reach, rest, waterRow, [level.playerStart], holeOnlyCells(level), NORMAL_OPTS);
  if (!abilities.has("baby")) return { all: normal, normal };
  // He starts as a baby where a baby amber can be bonked from (anywhere, if the power came from somewhere else).
  const ambers = Object.keys(level.amberContents).filter((at) => level.amberContents[at] === "baby").map(parseKey);
  const normalCells = cellList(normal);
  const seeds = ambers.length === 0 ? normalCells : normalCells.filter((c) => ambers.some((a) => a.tx === c.tx && c.ty - a.ty >= 1 && c.ty - a.ty <= reach.bonkRise));
  const all = new Set(normal);
  const open = withHolesOpen(level);
  const { rooms, holes } = holeRooms(level);
  const babyOpts = { runSpeed: BABY.runSpeed, glideRatio: glideRatio(true), holes };
  // A room opens once he has reached a hole beside it: explore again with it in.
  const opened = new Set<HoleRoom>();
  for (;;) {
    const locked = new Set<string>();
    for (const r of rooms) if (!opened.has(r)) for (const k of r.cells) locked.add(k);
    const found = explore(open, babyReach(reach), rest, waterRow, seeds, locked, babyOpts);
    let more = false;
    for (const r of rooms) {
      if (opened.has(r) || !r.holes.some((h) => found.has(h))) continue;
      opened.add(r);
      more = true;
    }
    if (!more) {
      for (const k of found) all.add(k);
      return { all, normal };
    }
  }
}

interface ExploreOpts {
  /** Ground speed in the air (px/s): the run speed of whoever is exploring. */
  runSpeed: number;
  glideRatio: number;
  /** Mouse-hole cells ("tx,ty"): dry, whatever the water line says. */
  holes: ReadonlySet<string>;
}

const NORMAL_OPTS: ExploreOpts = { runSpeed: T.runSpeed, glideRatio: glideRatio(false), holes: new Set() };

function explore(
  level: Level,
  reach: JumpReach,
  abilities: ReadonlySet<string>,
  waterRow: number | undefined,
  seeds: { tx: number; ty: number }[],
  holeOnly: ReadonlySet<string>,
  opts: ExploreOpts,
): Set<string> {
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
  // Ice breath: a minion frozen where it stands is a block to stand on (approximated at its spawn).
  if (abilities.has("iceBreath"))
    for (const sp of level.spawns) {
      if (!isEnemyKind(sp.kind) || sp.kind === "fainter" || sp.ty < 1) continue;
      const k = key(sp.tx, sp.ty - 1);
      if (!spotMap.has(k) && isAir(level.tiles[sp.ty - 1][sp.tx])) spotMap.set(k, { tx: sp.tx, ty: sp.ty - 1 });
    }
  // A fainting goat that makes a step: standing on its back, a charged jump goes that much higher.
  // Arni only gets there by climbing onto the goat (see the climb check below).
  const goatSteps = goatStepCells(level);
  for (const k of goatSteps) {
    const [tx, ty] = k.split(",").map(Number);
    spotMap.set(k, { tx, ty });
  }
  // Not counting on a perfect full charge: FAINTED.chargeFraction of one.
  const goatV = T.jumpVelocity + FAINTED.chargeFraction * (T.chargedJumpVelocity - T.jumpVelocity);
  const goatPx = heightPx(goatV) + FAINTED.stepPx;
  const goatRise = Math.floor(goatPx / TILE_SIZE);
  // How high Arni's feet can get, in px, for the climb onto a goat.
  const chargedPx = heightPx(T.chargedJumpVelocity);
  const kickPx = heightPx(T.wallKickY);
  const jumpPx = heightPx(T.jumpVelocity);
  const springPx = heightPx(T.springVelocity);
  // Updraft tops: Arni rides up to them and leaves from there like a jump (he can't stand there).
  const lifts = new Map<string, number>();
  for (const u of updrafts(level)) {
    const k = key(u.tx, u.ty);
    if (spotMap.has(k)) continue;
    spotMap.set(k, { tx: u.tx, ty: u.ty });
    hangOnly.add(k);
    lifts.set(k, u.bottom);
  }
  const carry = new Map<string, { dir: 1 | -1; extra: number }>();
  // Swirl currents (Starry Encore): modelled as an updraft up the swirl's rising side (see swirl.ts), only where it's open air.
  for (const sw of level.swirls) {
    const col = swirlLiftColumn(sw);
    if (!isAir(level.tiles[col.top]?.[col.tx] ?? null)) continue;
    let bottom = col.top;
    while (bottom < col.bottom && isAir(level.tiles[bottom + 1]?.[col.tx] ?? null)) bottom++;
    const k = key(col.tx, col.top);
    if (spotMap.has(k)) continue;
    spotMap.set(k, { tx: col.tx, ty: col.top });
    hangOnly.add(k);
    lifts.set(k, bottom);
    // Over its top the swirl carries him on in its spin direction, further than the jump alone (never more than a tile short of its radius).
    carry.set(k, { dir: sw.spin === "cw" ? 1 : -1, extra: Math.max(0, sw.r - 1) });
  }
  const spots = [...spotMap.values()].filter((c) => !holeOnly.has(key(c.tx, c.ty)));
  const runSpeed = opts.runSpeed;
  const withWind = Math.floor((reach.across * (runSpeed + T.windSpeed)) / runSpeed);
  const intoWind = Math.floor((reach.across * (runSpeed - T.windSpeed * (reach.headwind ?? 1))) / runSpeed);

  // Only levels with a side wind (> or <) need the per-jump wind scan.
  const sideWind = level.tiles.some((row) => row.some((k) => k === "windLeft" || k === "windRight"));
  const onSpring = (c: { tx: number; ty: number }) => isSpringTile(level.tiles[c.ty + 1]?.[c.tx] ?? null);

  // Bobbing islands (World 5) are solid: Arni gets onto one from above or the side, never up or down through it.
  const islands = level.spawns.filter((sp) => sp.kind === "island");
  const throughIsland = (a: { tx: number; ty: number }, b: { tx: number; ty: number }) =>
    islands.some(
      (i) =>
        a.tx >= i.tx && a.tx < i.tx + ISLAND.widthTiles && b.tx >= i.tx && b.tx < i.tx + ISLAND.widthTiles &&
        ((a.ty >= i.ty && b.ty < i.ty) || (a.ty < i.ty && b.ty >= i.ty)),
    );

  const seen = new Set(seeds.map((c) => key(c.tx, c.ty)));
  const queue = seeds.slice();
  const flooded = new Set<string>();
  while (queue.length) {
    const a = queue.shift()!;
    if (waterRow !== undefined && a.ty >= waterRow) {
      // Swimming: anywhere in this body of water, then a hop out at the surface.
      if (!flooded.has(key(a.tx, a.ty))) {
        waterBody(level, waterRow, a.tx, a.ty, flooded, opts.holes);
        for (const b of spots) {
          const k = key(b.tx, b.ty);
          if (!seen.has(k) && flooded.has(k)) {
            seen.add(k);
            queue.push(b);
          }
        }
      }
      const surfaceY = waterRow * TILE_SIZE;
      for (const b of spots) {
        const k = key(b.tx, b.ty);
        if (seen.has(k) || (surfaceY - (b.ty + 1) * TILE_SIZE > HOP_OUT_PX)) continue;
        // The swimmer's at the surface in this column or the next to it.
        // ...with open air over the line there (a ceiling on the water leaves no room to rise out).
        const hopFrom = (tx: number) => {
          if (!flooded.has(key(tx, waterRow))) return false;
          for (let r = 1; r <= HOP_CLEARANCE_ROWS; r++) if (isSolidTile(level, tx, waterRow - r)) return false;
          return true;
        };
        if (hopFrom(b.tx) || hopFrom(b.tx - 1) || hopFrom(b.tx + 1)) {
          seen.add(k);
          queue.push(b);
        }
      }
      continue;
    }
    // From a wall: only a kick, and no fresh tank (the jet pack refills on the ground).
    const aKey = key(a.tx, a.ty);
    const inLift = lifts.has(aKey);
    const onWall = hangOnly.has(aKey) && !inLift;
    const fuel = jet && !onWall && !inLift;
    let maxRise = onWall ? KICK_RISE : inLift ? reach.rise : onSpring(a) ? Math.max(reach.springRise, reach.chargedRise) : reach.chargedRise;
    if (fuel) maxRise = Math.max(maxRise, JET_RISE);
    if (goatSteps.has(aKey)) maxRise = Math.max(maxRise, goatRise);
    let risePx = onWall ? kickPx : inLift ? jumpPx : onSpring(a) ? Math.max(springPx, chargedPx) : chargedPx;
    if (fuel) risePx = Math.max(risePx, JET_RISE * TILE_SIZE);
    if (goatSteps.has(aKey)) risePx = Math.max(risePx, goatPx);
    const swirlCarry = carry.get(aKey);
    const acrossBase = reach.across + (fuel ? JET_RISE : 0);
    const hop = onWall ? Math.min(reach.rise, KICK_RISE) : reach.rise;
    for (const b of spots) {
      const k = key(b.tx, b.ty);
      if (seen.has(k)) continue;
      if (islands.length > 0 && throughIsland(a, b)) continue;
      // Into an updraft: anywhere along the column will do, so aim for the nearest row of it.
      const liftBottom = lifts.get(k);
      const to = liftBottom === undefined ? b : { tx: b.tx, ty: Math.min(Math.max(a.ty, b.ty), liftBottom) };
      const dx = Math.abs(to.tx - a.tx);
      const rise = a.ty - to.ty;
      const across = swirlCarry && Math.sign(to.tx - a.tx) === swirlCarry.dir ? acrossBase + swirlCarry.extra : acrossBase;
      // Onto a goat: up to its cell and then over the goat itself.
      if (goatSteps.has(k) && rise * TILE_SIZE + GOAT_CLIMB_PX > risePx) continue;
      // Wings: jump, then glide down the drop (plus the jump's own height).
      const glide = wings && rise <= 0 ? Math.floor((hop - rise) * opts.glideRatio) : 0;
      const fits = (acr: number) => (rise > 0 ? rise <= maxRise && dx <= acr : dx <= acr - rise + glide);
      // Cheap check first, with the most a tailwind could give: scanning for wind is the slow part.
      const tailAcross = Math.max(across, withWind + (across - reach.across));
      if (!fits(sideWind ? tailAcross : across)) continue;
      const wind = sideWind ? windAlong(level, reach, a, to) : 0;
      const across0 = wind > 0 ? tailAcross : wind < 0 ? Math.min(across, intoWind) : across;
      if (fits(across0)) {
        seen.add(k);
        queue.push(b);
      }
    }
  }
  // A hole he swam into counts as reached even though he can't stand in it.
  for (const h of opts.holes) if (flooded.has(h)) seen.add(h);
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

/** Options for the lint. `slam`: the ground-pound slam is a base ability (preview): ↓ in mid-air cracks an amber Arni can stand on top of. Breakable blocks are never obstacles in this model, so that is all a slam adds. Baby Arni can't slam. */
export interface LintOptions {
  slam?: boolean;
}

/** Can a block at (tx, ty) be bonked from below from one of these cells? (Baby-only cells bonk with the baby's smaller reach.) */
function bonkableAt(cells: { all: Set<string>; normal: Set<string> }, reach: JumpReach, tx: number, ty: number, inRoom: ReadonlySet<string>, slam = false): boolean {
  // A slam from above: Arni (not a baby) reaches the cell on top of the amber, and slams it.
  if (slam && !inRoom.has(key(tx, ty)) && cells.normal.has(key(tx, ty - 1))) return true;
  // A block inside a hole room is only bonked from inside it (or from a hole): never from across the wall.
  const normal = cellList(cells.normal);
  if (!inRoom.has(key(tx, ty)) && bonkableFrom(normal, reach, tx, ty)) return true;
  if (cells.all.size === cells.normal.size) return false;
  const only = cellList(new Set([...cells.all].filter((k) => !cells.normal.has(k))));
  return bonkableFrom(only, babyReach(reach), tx, ty);
}

/**
 * The level with every locked door open. The model doesn't play the keys (that every door has
 * a key is `enoughKeys`' job): a door is a wall only until its key is found, so for "can he get
 * there" it is open. A level whose door is meant to stop him must put its key before it.
 */
function withDoorsOpen(level: Level): Level {
  if (!level.tiles.some((row) => row.some((k) => k === "lockedDoor"))) return level;
  return { ...level, tiles: level.tiles.map((row) => row.map((k) => (k === "lockedDoor" ? null : k))) };
}

/**
 * The powers Arni can pick up in this level: start with none,
 * add the power of every amber he can reach, and repeat until nothing new
 * turns up (a power can open the way to the next amber).
 */
export function abilitiesInReach(levelIn: Level, reach: JumpReach, waterRow?: number, opts: LintOptions = {}): Set<Ability> {
  const level = withDoorsOpen(levelIn);
  const movement = NEW_POWERS as readonly string[];
  const rooms = holeRoomCells(level);
  const have = new Set<Ability>();
  for (;;) {
    const cells = reachableDetail(level, reach, have, waterRow);
    let added = false;
    for (const at of Object.keys(level.amberContents)) {
      const power = level.amberContents[at];
      if (movement.indexOf(power) < 0 || have.has(power as Ability)) continue;
      const { tx, ty } = parseKey(at);
      if (!bonkableAt(cells, reach, tx, ty, rooms, opts.slam)) continue;
      have.add(power as Ability);
      added = true;
    }
    if (!added) return have;
  }
}

/**
 * Everything placed in the level that Arni can't get to (using the powers he can find there). Empty = all good.
 *
 * A staged boss fight with several arenas (the finale's deck and roof) is not walked: Arni is set down
 * in each later arena when its stage opens. So what stands in a later arena is checked from that arena's
 * entry (where `stageEntry` puts him), on its own, and the rest from the player start as ever.
 */
export function unreachableThings(levelIn: Level, reach: JumpReach, waterRow?: number, opts: LintOptions = {}): Unreachable[] {
  const arenas = levelIn.spawns.filter((s) => s.kind === "rex").length > 1 ? findArenas(levelIn).slice(1) : [];
  if (arenas.length === 0) return unreachableFrom(levelIn, reach, waterRow, opts);
  const inArena = (a: Arena) => (u: { tx: number; ty: number }) => u.tx >= a.gateTx && u.tx <= a.rightTx && u.ty <= a.floorTy;
  const inLater = (u: { tx: number; ty: number }) => arenas.some((a) => inArena(a)(u));
  const out = unreachableFrom(levelIn, reach, waterRow, opts).filter((u) => !inLater(u));
  for (const a of arenas) {
    const entry = { tx: Math.floor(stageEntry(a).x / TILE_SIZE), ty: a.floorTy };
    // The gate has risen behind him: the arena is closed on the left, so nothing below the deck's side is credited.
    const tiles = levelIn.tiles.map((row, ty) => (ty <= a.floorTy ? row.map((k, tx) => (tx === a.gateTx ? ("ground" as const) : k)) : row));
    out.push(...unreachableFrom({ ...levelIn, tiles, playerStart: entry }, reach, waterRow, opts).filter(inArena(a)));
  }
  return out.sort((x, y) => x.ty - y.ty || x.tx - y.tx);
}

function unreachableFrom(levelIn: Level, reach: JumpReach, waterRow: number | undefined, opts: LintOptions): Unreachable[] {
  const level = withDoorsOpen(levelIn);
  const abilities = abilitiesInReach(level, reach, waterRow, opts);
  const detail = reachableDetail(level, reach, abilities, waterRow);
  const cells = detail.all;
  const normalList = cellList(detail.normal);
  const babyOnlyList = cellList(new Set([...cells].filter((k) => !detail.normal.has(k))));
  const smaller = babyReach(reach);
  const rooms = holeRoomCells(level);
  const behindHoles = abilities.has("baby") ? new Set<string>() : holeOnlyCells(level);

  // A pickup inside a hole room is grabbed only from inside it (or from a hole), never across the wall from a normal cell.
  const grabbable = (tx: number, ty: number) =>
    (!rooms.has(key(tx, ty)) && normalList.some((r) => Math.abs(r.tx - tx) <= 2 && r.ty - ty >= 0 && r.ty - ty <= reach.grabRise)) ||
    babyOnlyList.some((r) => Math.abs(r.tx - tx) <= 2 && r.ty - ty >= 0 && r.ty - ty <= smaller.grabRise);
  const bonkable = (tx: number, ty: number) => bonkableAt(detail, reach, tx, ty, rooms, opts.slam);

  const out: Unreachable[] = [];
  for (const s of level.spawns) {
    if (s.kind === "platformH" || s.kind === "platformV" || s.kind === "island" || s.kind === "sunflower" || s.kind === "gate" || s.kind === "icicle") continue; // gadgets and hazards, not goals
    // Behind a mouse hole without the baby power: a wall is between them, however close the cells are.
    if (behindHoles.has(key(s.tx, s.ty))) {
      out.push({ what: s.kind, tx: s.tx, ty: s.ty });
      continue;
    }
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
