/**
 * Cutie and the goat guard (Arni 2 preview, Goat Keep): the Keep's main door
 * (`M`, 2×3 tiles, marked at its bottom-left) is shut, and a big goat guard
 * stands just left of it. He doesn't hurt Arni: walk into him and he shakes
 * his head and shoves him gently back. Cutie (`u`), a baby goat, waits
 * somewhere in the level; once Arni reaches her she follows him (the buddy's
 * follow, follow.ts). She can't be hurt and nothing chases her; if she ends
 * up far behind, or Arni respawns at a checkpoint, she pops back beside him.
 * Bring her to the guard and he melts: the level holds still for about two
 * seconds while hearts float up, he bleats happily, and the door opens.
 * Cutie stays with him afterwards: she's home.
 *
 * Reachability ignores walls, so the shut door doesn't change what the level
 * checks see: the nest behind it counts as reachable, which is right once
 * Cutie is brought. `cutieProblems` checks the rest: the door and guard fit,
 * and Arni can bring her from her spot back to the guard.
 *
 * Pure: the scene systems (Cutie, KeepDoor) draw and time it.
 * Design: docs/arni-2-plan.md "Goats", docs/arni-keep-levels.md K1.
 */
import { overlaps, type Rect } from "./combat.js";
import { TILE_SIZE as T } from "./constants.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level, TilePos } from "./level/parseLevel.js";
import { reachableCells, type JumpReach } from "./level/reachability.js";

export const CUTIE = {
  /** How big she's drawn (px; her art is 48). */
  size: 60,
  /** She's where Arni was this long ago (the buddy: 260 ms)… */
  lagMs: 420,
  /** …and this far behind him: past the buddy (82 px) plus most of a baby, so they don't sit on each other. */
  behind: 150,
  /** Waiting, she bleats and hops for Arni once he's this close (px). */
  noticePx: 4 * T,
  /** …every so often. */
  callEveryMs: 2200,
  /** Arni reaches her when he touches her, give or take this (px). */
  reachPad: 16,
  /** Following, further than this from Arni (8 tiles) and she pops back beside him. */
  lostPx: 8 * T,
  /** She meets the guard when she's this close to him, on his floor (px). */
  meltRangePx: 4 * T,
} as const;

export const GUARD = {
  /** His art is 128×160; the part that blocks is a bit narrower and shorter. */
  inset: 8,
  height: 150,
  /** Shove Arni at most this often (ms)… */
  shoveEveryMs: 300,
  /** …and say "No dinos!" at most this often. */
  sayEveryMs: 2500,
} as const;

/** The melt moment's beats (ms from Cutie meeting the guard). */
export const MELT = {
  /** Cutie hops over to his side, bleating. */
  hopMs: 400,
  cutieBleatMs: 150,
  /** Hearts float up from him, one every gap. */
  heartsFromMs: 450,
  hearts: 8,
  heartGapMs: 110,
  /** He melts (melted art) with a happy bleat. */
  meltMs: 700,
  /** The door swings open. */
  doorMs: 1500,
  /** Control comes back. */
  doneMs: 2200,
} as const;

export type CutieMode = "waiting" | "following" | "home";

export interface CutieState {
  mode: CutieMode;
}

export function startCutie(): CutieState {
  return { mode: "waiting" };
}

/** Where she can be touched, from her feet. */
export function cutieRect(feet: { x: number; y: number }): Rect {
  const h = CUTIE.size / 2;
  return { left: feet.x - h, right: feet.x + h, top: feet.y - CUTIE.size, bottom: feet.y };
}

const feetOf = (r: Rect) => ({ x: (r.left + r.right) / 2, y: r.bottom });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** Waiting, she starts following the moment Arni touches her. */
export function reachCutie(s: CutieState, arni: Rect, feet: { x: number; y: number }): CutieState {
  if (s.mode !== "waiting") return s;
  const r = cutieRect(feet);
  const p = CUTIE.reachPad;
  return overlaps(arni, { left: r.left - p, right: r.right + p, top: r.top - p, bottom: r.bottom + p }) ? { mode: "following" } : s;
}

/** Waiting, and Arni is close enough for her to call him. */
export function noticesArni(s: CutieState, arni: Rect, feet: { x: number; y: number }): boolean {
  return s.mode === "waiting" && dist(feetOf(arni), feet) <= CUTIE.noticePx;
}

/** Following, but too far from Arni's feet: pop her back beside him. */
export function isLost(s: CutieState, feet: { x: number; y: number }, arniFeet: { x: number; y: number }): boolean {
  return s.mode === "following" && dist(feet, arniFeet) > CUTIE.lostPx;
}

/** Arni respawned at a checkpoint: once found she keeps following, popping in beside him. */
export function afterRespawn(s: CutieState): { state: CutieState; popBack: boolean } {
  return { state: s, popBack: s.mode === "following" };
}

/** She's with the guard now (after the melt): she stays. */
export function arriveHome(s: CutieState): CutieState {
  return s.mode === "following" ? { mode: "home" } : s;
}

/** Following, she's reached the guard (close, on his floor) and Arni is on the ground: the melt starts. */
export function meetsGuard(s: CutieState, feet: { x: number; y: number }, guard: Rect, arniGrounded: boolean): boolean {
  if (s.mode !== "following" || !arniGrounded) return false;
  if (Math.abs(feet.y - guard.bottom) > T * 0.75) return false;
  const gap = feet.x < guard.left ? guard.left - feet.x : feet.x > guard.right ? feet.x - guard.right : 0;
  return gap <= CUTIE.meltRangePx;
}

// ── The guard and the main door ─────────────────────────────────────

/** The level's main door (its bottom-left tile), if it has one. */
export function mainDoor(level: Level): TilePos | null {
  const s = level.spawns.filter((sp) => sp.kind === "mainDoor")[0];
  return s ? { tx: s.tx, ty: s.ty } : null;
}

/** Where Cutie starts, if the level has her. */
export function findCutie(level: Level): TilePos | null {
  const s = level.spawns.filter((sp) => sp.kind === "cutie")[0];
  return s ? { tx: s.tx, ty: s.ty } : null;
}

/** The door: 2 tiles wide and 3 tall, up from its bottom-left tile. */
export function doorRect(at: TilePos): Rect {
  return { left: at.tx * T, right: (at.tx + 2) * T, top: (at.ty - 2) * T, bottom: (at.ty + 1) * T };
}

/** The guard: the 2 tiles just left of the door, on its floor. */
export function guardRect(at: TilePos): Rect {
  const bottom = (at.ty + 1) * T;
  return { left: (at.tx - 2) * T + GUARD.inset, right: at.tx * T, top: bottom - GUARD.height, bottom };
}

/** Where Cutie sits when she's home: at the guard's front hoof. */
export function homeSpot(guard: Rect): { x: number; y: number } {
  return { x: guard.left - CUTIE.size / 2 + 6, y: guard.bottom };
}

/** Arni walked into the (unmelted) guard: which way to shove him (away from the guard's middle), or 0. */
export function guardShove(arni: Rect, guard: Rect): -1 | 0 | 1 {
  if (!overlaps(arni, guard)) return 0;
  return (arni.left + arni.right) / 2 < (guard.left + guard.right) / 2 ? -1 : 1;
}

export interface MeltTimeline {
  cutieBleatMs: number;
  /** When each heart sets off. */
  hearts: number[];
  /** The guard's happy bleat. */
  bleatMs: number;
  meltMs: number;
  doorMs: number;
  doneMs: number;
}

export function meltTimeline(): MeltTimeline {
  const hearts: number[] = [];
  for (let i = 0; i < MELT.hearts; i++) hearts.push(MELT.heartsFromMs + i * MELT.heartGapMs);
  return { cutieBleatMs: MELT.cutieBleatMs, hearts, bleatMs: MELT.meltMs, meltMs: MELT.meltMs, doorMs: MELT.doorMs, doneMs: MELT.doneMs };
}

// ── Level lint ──────────────────────────────────────────────────────

const clear = (level: Level, tx: number, ty: number) => ty >= 0 && ty < level.height && tx >= 0 && tx < level.width && level.tiles[ty][tx] === null;
const floor = (level: Level, tx: number, ty: number) => {
  const k = level.tiles[ty]?.[tx];
  return !!k && TILE_PROPS[k].standable;
};

/** What's wrong with a level's Cutie and main door (empty = fine, or neither is there). */
export function cutieProblems(level: Level, reach: JumpReach): string[] {
  const doors = level.spawns.filter((s) => s.kind === "mainDoor");
  const cuties = level.spawns.filter((s) => s.kind === "cutie");
  const out: string[] = [];
  if (doors.length && !cuties.length) out.push("a main door M needs Cutie (u)");
  if (cuties.length && !doors.length) out.push("Cutie (u) needs a main door M");
  if (doors.length > 1 || cuties.length > 1) out.push("only one Cutie and one main door per level");
  const d = doors[0];
  if (!d) return out;
  const cells = (x0: number, x1: number, y0: number, y1: number) => {
    const c: TilePos[] = [];
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) c.push({ tx, ty });
    return c;
  };
  if (!cells(d.tx, d.tx + 1, d.ty - 2, d.ty).every((c) => clear(level, c.tx, c.ty))) out.push("the main door M's 2×3 cells aren't clear");
  if (!floor(level, d.tx, d.ty + 1) || !floor(level, d.tx + 1, d.ty + 1)) out.push("the main door M needs floor under it");
  if (!cells(d.tx - 2, d.tx - 1, d.ty - 1, d.ty).every((c) => clear(level, c.tx, c.ty))) out.push("the guard's cells left of M aren't clear");
  if (!floor(level, d.tx - 2, d.ty + 1) || !floor(level, d.tx - 1, d.ty + 1)) out.push("the guard needs floor under him");
  const u = cuties[0];
  if (u && !reachableCells({ ...level, playerStart: { tx: u.tx, ty: u.ty } }, reach).has(`${d.tx - 1},${d.ty}`)) out.push("Arni can't bring Cutie back to the guard");
  return out;
}
