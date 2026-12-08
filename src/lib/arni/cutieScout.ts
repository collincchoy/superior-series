/**
 * Cutie the scout (Arni 2 preview, Avalanche Pass w3-4): she isn't a follower
 * (cutie.ts) but a guide to the secret trail. She waits on the safe ground
 * and starts bleating "this way!" when Arni walks up to her (within about 8
 * tiles), whether or not the avalanche has stopped, so running past can't
 * skip her. When Arni comes within about 4 tiles she hops up the hidden
 * scaffold ledges, waiting on each until Arni is close to it, and finally
 * goes into the cave mouth (`@`, the level's secret exit). She never goes
 * back left.
 *
 * A level has her through `LevelDef.cutieScout` (not a `u`, which means a
 * follower and needs a main door M); the cave is the level's secret exit.
 *
 * Pure: the scene system (CutieScout) draws her and plays the sounds.
 * Design: docs/arni-keep-levels.md section 3.
 */
import { TILE_SIZE as T } from "./constants.js";
import type { Level, TilePos } from "./level/parseLevel.js";
import { TILE_PROPS } from "./level/legend.js";

/** A ledge to hop onto: `w` scaffold tiles from (tx, ty) rightwards, ty being their row. */
export interface ScoutLedge {
  tx: number;
  ty: number;
  w: number;
}

export interface ScoutDef {
  /** The tile she stands in at the start (feet on the floor below). */
  at: TilePos;
  /** The ledges, in order: each further right and higher. The cave comes after the last. */
  ledges: readonly ScoutLedge[];
}

export const SCOUT = {
  /** She notices Arni, and starts calling, once he's this close (px, horizontally). */
  noticePx: 8 * T,
  /** She hops once Arni is this close (px, horizontally) to where she's standing. */
  closePx: 4 * T,
  /** A hop from one stop to the next. */
  hopMs: 650,
  /** While calling she bleats every so often. */
  callEveryMs: 2200,
} as const;

/** Where she stands (feet): the start, each ledge's top middle, then the cave's `@`. */
export function scoutPath(def: ScoutDef, cave: TilePos): { x: number; y: number }[] {
  return [
    { x: def.at.tx * T + T / 2, y: (def.at.ty + 1) * T },
    ...def.ledges.map((l) => ({ x: (l.tx + l.w / 2) * T, y: l.ty * T })),
    { x: cave.tx * T + T / 2, y: (cave.ty + 1) * T },
  ];
}

export type ScoutPhase = "waiting" | "calling" | "hopping" | "gone";

export interface ScoutState {
  phase: ScoutPhase;
  /** Which stop of the path she's at (or leaving, while hopping). Only ever goes up. */
  at: number;
  callMs: number;
  hopMs: number;
}

export type ScoutEvent = "call" | "hop" | "land" | "enter";

export function startScout(): ScoutState {
  return { phase: "waiting", at: 0, callMs: 0, hopMs: 0 };
}

export interface ScoutInput {
  /** Arni's x (px). */
  arniX: number;
  dtMs: number;
}

/** One step; at most one event (call: bleat and bubble; hop: leaves for the next stop; land: on a ledge; enter: into the cave, gone). */
export function stepScout(s: ScoutState, path: readonly { x: number; y: number }[], input: ScoutInput): { state: ScoutState; event?: ScoutEvent } {
  if (s.phase === "gone") return { state: s };
  if (s.phase === "waiting") {
    const near = Math.abs(input.arniX - path[s.at].x) <= SCOUT.noticePx;
    return near ? { state: { ...s, phase: "calling", callMs: 0 }, event: "call" } : { state: s };
  }
  if (s.phase === "hopping") {
    const hopMs = s.hopMs + input.dtMs;
    if (hopMs < SCOUT.hopMs) return { state: { ...s, hopMs } };
    const at = s.at + 1;
    if (at >= path.length - 1) return { state: { phase: "gone", at, callMs: 0, hopMs: 0 }, event: "enter" };
    return { state: { phase: "calling", at, callMs: 0, hopMs: 0 }, event: "land" };
  }
  // calling
  if (Math.abs(input.arniX - path[s.at].x) <= SCOUT.closePx) return { state: { ...s, phase: "hopping", hopMs: 0 }, event: "hop" };
  const callMs = s.callMs + input.dtMs;
  if (callMs >= SCOUT.callEveryMs) return { state: { ...s, callMs: 0 }, event: "call" };
  return { state: { ...s, callMs } };
}

/** What's wrong with a level's scout (empty = fine). `cave` is the level's secret exit, if it has one. */
export function scoutProblems(level: Level, def: ScoutDef, cave: TilePos | null): string[] {
  if (!cave) return ["the scout needs a secret exit @ to lead to"];
  const out: string[] = [];
  const solid = (tx: number, ty: number) => {
    const k = level.tiles[ty]?.[tx];
    return !!k && TILE_PROPS[k].standable;
  };
  const path = scoutPath(def, cave);
  for (let i = 1; i < path.length; i++) {
    if (path[i].x <= path[i - 1].x) out.push(`the scout's stop ${i} isn't to the right of the one before`);
    if (path[i].y > path[i - 1].y) out.push(`the scout's stop ${i} is lower than the one before`);
  }
  if (!solid(def.at.tx, def.at.ty + 1)) out.push("the scout needs floor under her start");
  for (const l of def.ledges) for (let i = 0; i < l.w; i++) if (!solid(l.tx + i, l.ty)) out.push(`the scout's ledge at ${l.tx + i},${l.ty} isn't solid`);
  return out;
}
