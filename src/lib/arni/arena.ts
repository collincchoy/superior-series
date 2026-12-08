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
  /** Row Arni and Rex stand in. */
  floorTy: number;
  rex: TilePos;
}

/** Arni's x past which the fight starts and the gate rises. */
export function arenaTriggerX(a: Arena): number {
  return (a.leftTx + 1.5) * TILE_SIZE;
}

export function findArena(level: Level): Arena | null {
  const rex = level.spawns.find((s) => s.kind === "rex");
  if (!rex) return null;
  const gate = level.spawns.find((s) => s.kind === "gate" && s.ty === rex.ty && s.tx < rex.tx);
  if (!gate) throw new Error("Rex's arena needs a gate '|' on the same row, to Rex's left");
  let right = rex.tx;
  while (right + 1 < level.width && !isSolidTile(level, right + 1, rex.ty)) right++;
  return { gateTx: gate.tx, leftTx: gate.tx + 1, rightTx: right, floorTy: rex.ty, rex: { tx: rex.tx, ty: rex.ty } };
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
