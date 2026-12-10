/**
 * A headroom lint (Arni 2 preview). reachability.ts has no height: it can count a stand cell
 * under a one-row overhang, where Arni (78 px, 1.22 tiles) doesn't fit standing. He can crouch and
 * crawl (44 px, player.ts) so a one-row gap is a tunnel he crawls through, but he can't jump into it,
 * land in it or stand there. So: every cell he can stand in must have two clear rows (its own and the one
 * above it), unless it is part of a crawl tunnel, a horizontal run of one-row cells that is open
 * at both ends onto cells with two clear rows (he walks in, crawls through and stands up again).
 */
import { TILE_PROPS } from "./legend.js";
import { abilitiesInReach, jumpReach, standCells, unreachableThings, type JumpReach } from "./reachability.js";
import type { Level } from "./parseLevel.js";

export interface HeadroomProblem {
  /** The first and last column of the cramped run, and its row (the row he stands in). */
  tx0: number;
  tx1: number;
  ty: number;
  /**
   * "tunnel": open at both ends onto standing room, so he crawls through (allowed).
   * "dug": the ceiling is snow or sand and the dig claws are in reach in this level (allowed: a dug tunnel).
   * "nook": cramped and not a way through, but nothing in the level needs it (harmless; the model's stand cell is an artifact).
   * "needed": cramped, not a tunnel, and something placed in the level can only be reached by standing there: a real problem.
   */
  type: "tunnel" | "dug" | "nook" | "needed";
}

const solidAt = (level: Level, tx: number, ty: number): boolean => {
  const k = level.tiles[ty]?.[tx];
  return !!k && k !== "lockedDoor" && TILE_PROPS[k].solid; // a locked door is open once its key is found (as in reachability.ts)
};

/** Reachable stand cells with fewer than 2 clear rows (the cell and the one above it), grouped into runs along a row. */
export function headroomProblems(level: Level, reach: JumpReach = jumpReach(), waterRows: readonly (number | undefined)[] = [undefined], slam = true): HeadroomProblem[] {
  const stand = new Set<string>();
  for (const w of waterRows) for (const k of standCells(level, reach, w, { slam })) stand.add(k);
  const cramped = (tx: number, ty: number) => stand.has(`${tx},${ty}`) && (ty < 1 || solidAt(level, tx, ty - 1));
  const roomy = (tx: number, ty: number) => stand.has(`${tx},${ty}`) && !cramped(tx, ty);
  let canDig = false;
  for (const w of waterRows) if (abilitiesInReach(level, reach, w, { slam }).has("dig")) canDig = true;
  const runs: HeadroomProblem[] = [];
  for (let ty = 0; ty < level.height; ty++) {
    for (let tx = 0; tx < level.width; tx++) {
      if (!cramped(tx, ty) || cramped(tx - 1, ty)) continue;
      let tx1 = tx;
      while (cramped(tx1 + 1, ty)) tx1++;
      let type: HeadroomProblem["type"] = "nook";
      let dug = true;
      for (let x = tx; x <= tx1; x++) dug = dug && ty >= 1 && !!level.tiles[ty - 1][x] && TILE_PROPS[level.tiles[ty - 1][x]!].diggable;
      if (dug && canDig) type = "dug";
      else if (roomy(tx - 1, ty) && roomy(tx1 + 1, ty)) type = "tunnel";
      runs.push({ tx0: tx, tx1, ty, type });
      tx = tx1;
    }
  }
  // Is anything lost if he can't stand in a nook? Fill each one with ground in turn and ask the reachability model again.
  const baseline = new Set<string>();
  const nooks = runs.filter((r) => r.type === "nook");
  const lostWith = (tiles: Level["tiles"]): string[] => {
    const after = new Set<string>();
    for (const w of waterRows) for (const u of unreachableThings({ ...level, tiles }, reach, w, { slam })) after.add(`${u.what} ${u.tx},${u.ty}`);
    return [...after].filter((k) => !baseline.has(k));
  };
  if (nooks.length) {
    for (const w of waterRows) for (const u of unreachableThings(level, reach, w, { slam })) baseline.add(`${u.what} ${u.tx},${u.ty}`);
    for (const r of nooks) {
      const tiles = level.tiles.map((row) => row.slice());
      for (let x = r.tx0; x <= r.tx1; x++) tiles[r.ty][x] = "ground";
      if (lostWith(tiles).length) r.type = "needed";
    }
  }
  return runs;
}
