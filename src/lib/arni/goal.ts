/**
 * How a level ends: at a boss arena (`|` gate + boss `K`), or, for levels
 * without a boss, at the goal nest (`N`). Never both.
 */
import type { Level, TilePos } from "./level/parseLevel.js";

export type Goal = "boss" | "nest";

/** The goal nest, if the level has one. A level may have at most one. */
export function findNest(level: Level): TilePos | null {
  const nests = level.spawns.filter((s) => s.kind === "nest");
  if (nests.length > 1) throw new Error("A level can have only one goal nest 'N'");
  return nests.length ? { tx: nests[0].tx, ty: nests[0].ty } : null;
}

/** The secret exit (`@`), if the level has one. A level may have at most one. */
export function findSecretExit(level: Level): TilePos | null {
  const exits = level.spawns.filter((s) => s.kind === "secretExit");
  if (exits.length > 1) throw new Error("A level can have only one secret exit '@'");
  return exits.length ? { tx: exits[0].tx, ty: exits[0].ty } : null;
}

export function levelGoal(level: Level): Goal {
  const nest = findNest(level);
  const boss = level.spawns.some((s) => s.kind === "rex");
  if (nest && boss) throw new Error("A level ends at a nest 'N' or a boss arena, not both");
  if (!nest && !boss) throw new Error("A level needs a goal nest 'N' or a boss arena ('|' + 'K'), or it can't be won");
  return nest ? "nest" : "boss";
}
