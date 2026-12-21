/** Rex's arena: from the gate (`|`) to the wall on Rex's (`K`) right. */
import { countsAsFoe, isEnemyKind, type Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { isSolidTile } from "./level/collision.js";
import type { Level, Spawn, TilePos } from "./level/parseLevel.js";

export interface Arena {
  /** Column where the gate rises once the fight starts. */
  gateTx: number;
  /** First and last walkable columns inside the arena. */
  leftTx: number;
  rightTx: number;
  /** Row the gate and Arni stand in: the main floor. The boss's spot (`rex`) is on it too, or on a step up to MAX_POST_RISE rows over it. */
  floorTy: number;
  rex: TilePos;
}

/** A boss's spot may be raised this many rows over the arena's main floor (the gate's row). */
export const MAX_POST_RISE = 2;

/** Arni's x past which the fight starts and the gate rises. */
export function arenaTriggerX(a: Arena): number {
  return (a.leftTx + 1.5) * TILE_SIZE;
}

export function findArena(level: Level): Arena | null {
  // A staged fight with several boss spots: "the" arena is the first one, by gate.
  if (level.spawns.filter((s) => s.kind === "rex").length > 1) return findArenas(level)[0] ?? null;
  const rex = level.spawns.find((s) => s.kind === "rex");
  if (!rex) return null;
  const gates = level.spawns.filter((s) => s.kind === "gate" && s.tx < rex.tx);
  // On his row, or a little below it: Captain Plantain's post is on a raised stern over the main deck.
  const gate = gates.find((s) => s.ty === rex.ty) ?? gates.find((s) => s.ty > rex.ty && s.ty <= rex.ty + MAX_POST_RISE);
  if (!gate) throw new Error("Rex's arena needs a gate '|' on the same row, to Rex's left");
  let right = rex.tx;
  while (right + 1 < level.width && !isSolidTile(level, right + 1, rex.ty)) right++;
  return { gateTx: gate.tx, leftTx: gate.tx + 1, rightTx: right, floorTy: gate.ty, rex: { tx: rex.tx, ty: rex.ty } };
}

/**
 * Every arena of a staged boss fight, left to right (by gate column, then top to bottom): each boss
 * spot (`K`) with the nearest gate (`|`) to its left on its row. A level with one boss spot gets
 * exactly `[findArena(level)]`. A gate can serve one arena only.
 */
export function findArenas(level: Level): Arena[] {
  const gates = level.spawns.filter((s) => s.kind === "gate");
  const used = new Set<Spawn>();
  const arenas: Arena[] = [];
  if (level.spawns.filter((s) => s.kind === "rex").length === 1) return [findArena(level)!];
  for (const rex of level.spawns.filter((s) => s.kind === "rex")) {
    let gate: Spawn | null = null;
    for (const g of gates) if (g.ty === rex.ty && g.tx < rex.tx && (!gate || g.tx > gate.tx)) gate = g;
    if (!gate || used.has(gate)) throw new Error("Each boss spot needs a gate '|' of its own on the same row, to its left");
    used.add(gate);
    let right = rex.tx;
    while (right + 1 < level.width && !isSolidTile(level, right + 1, rex.ty)) right++;
    arenas.push({ gateTx: gate.tx, leftTx: gate.tx + 1, rightTx: right, floorTy: rex.ty, rex: { tx: rex.tx, ty: rex.ty } });
  }
  return arenas.sort((a, b) => a.gateTx - b.gateTx || a.floorTy - b.floorTy);
}

/** The camera is locked to this box while the arena's fight is on: the gate to the right wall, the level's full height. */
export function arenaCameraBounds(a: Arena, levelRows: number): { x: number; y: number; width: number; height: number } {
  return { x: a.gateTx * TILE_SIZE, y: 0, width: (a.rightTx - a.gateTx + 1) * TILE_SIZE, height: levelRows * TILE_SIZE };
}

/** Minions placed inside the arena — Rex's throne guards in the final level. */
export function arenaGuards(level: Level, arena: Arena): Spawn[] {
  return level.spawns.filter((s) => isEnemyKind(s.kind) && countsAsFoe(s.kind) && s.tx >= arena.leftTx && s.tx <= arena.rightTx);
}

/**
 * A floor only the boss stands on: the top of the arena's floor tiles, wall to
 * wall. Breakable floors (Banana Split's thin-ice lake) give way under Arni,
 * but the boss skates over the holes instead of dropping into them and getting
 * stuck below the arena where it can never crash into a wall.
 */
export function bossFloor(a: Arena): Rect {
  const top = (a.floorTy + 1) * TILE_SIZE;
  return { left: a.leftTx * TILE_SIZE, right: (a.rightTx + 1) * TILE_SIZE, top, bottom: top + TILE_SIZE / 2 };
}

/**
 * Keep a boss's box (`left`, `width`) between the arena's walls for the next
 * physics step of `dtMs`: its position is clamped in, and its speed is limited
 * so the step can't carry it past a wall (a fast dash on a long frame would
 * otherwise tunnel out through the gate). Returns the position and speed to use.
 */
export function keepInArena(left: number, width: number, vx: number, dtMs: number, edgeLeft: number, edgeRight: number): { left: number; vx: number } {
  const x = Math.max(edgeLeft, Math.min(edgeRight - width, left));
  const dt = Math.max(1e-6, dtMs / 1000);
  const room = vx < 0 ? (x - edgeLeft) / dt : (edgeRight - width - x) / dt;
  const limit = Math.abs(vx) > room ? Math.sign(vx) * room : vx;
  return { left: x, vx: limit || 0 };
}

/** Is the boss held between the arena's walls? Every boss that asks for it; Rex too in the preview (his hop back after a hit slipped out through the gate). */
export function bossHeldInArena(staysInArena: boolean, preview: boolean): boolean {
  return staysInArena || preview;
}
