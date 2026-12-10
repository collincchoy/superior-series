import type { Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { isSolidTile } from "./level/collision.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/**
 * Water (World 4: Lagoon; Arni 2 preview only) is a surface line, not a
 * tile: every open cell below the line is water. A level's line is fixed,
 * a tide on a timer, or a list of steps a boss moves it through (the
 * pirate deck flooding phase by phase). Surfaces are tile rows: the line
 * runs along the top edge of that row, so `surface: 5` floods row 5 down.
 */
export type WaterDef =
  | { kind: "fixed"; surface: number }
  | {
      kind: "tide";
      /** Surface row at low and high tide (high water is the smaller row). */
      low: number;
      high: number;
      /** The cycle, from the start of low tide: hold low, rise, hold high, fall. */
      lowMs: number;
      riseMs: number;
      highMs: number;
      fallMs: number;
      /** A warning at the end of the low hold, before the water starts rising (0 = none). */
      warnMs: number;
    }
  | {
      kind: "steps";
      /** Surface rows, in order; the boss runtime advances the step. */
      surfaces: readonly number[];
      /** How long the water takes to move to the next step. */
      moveMs: number;
    };

export type WaterMotion = "rising" | "falling" | "still";

/** Ease in and out, so the water starts and stops gently. */
const ease = (p: number): number => p * p * (3 - 2 * p);

const wrap = (ms: number, cycle: number): number => ((ms % cycle) + cycle) % cycle;

/** How long one full tide takes. */
export function tideCycleMs(def: Extract<WaterDef, { kind: "tide" }>): number {
  return def.lowMs + def.riseMs + def.highMs + def.fallMs;
}

interface Moment {
  /** Surface row (fractional while moving). */
  row: number;
  motion: WaterMotion;
}

function moment(def: WaterDef, ms: number, step: number, fromRow?: number): Moment {
  if (def.kind === "fixed") return { row: def.surface, motion: "still" };
  if (def.kind === "steps") {
    const last = def.surfaces.length - 1;
    const i = Math.max(0, Math.min(last, step));
    const to = def.surfaces[i];
    if (i === 0 || ms >= def.moveMs) return { row: to, motion: "still" };
    const from = fromRow ?? def.surfaces[i - 1];
    const p = ease(Math.max(0, ms) / def.moveMs);
    return { row: from + (to - from) * p, motion: to < from ? "rising" : to > from ? "falling" : "still" };
  }
  let p = wrap(ms, tideCycleMs(def));
  if (p < def.lowMs) return { row: def.low, motion: "still" };
  p -= def.lowMs;
  if (p < def.riseMs) return { row: def.low + (def.high - def.low) * ease(p / def.riseMs), motion: "rising" };
  p -= def.riseMs;
  if (p < def.highMs) return { row: def.high, motion: "still" };
  p -= def.highMs;
  return { row: def.high + (def.low - def.high) * ease(p / def.fallMs), motion: "falling" };
}

/**
 * The surface's y (px) at `ms`. For a tide, `ms` is the level clock; for
 * steps, it's the time since the program moved to `step`, and `fromRow` is
 * where the line was when it did (so advancing mid-move doesn't jump).
 */
export function waterSurfaceY(def: WaterDef, ms: number, step = 0, fromRow?: number): number {
  return moment(def, ms, step, fromRow).row * TILE_SIZE;
}

/** Every surface row a level's reachability must hold at: a tide's low and high water, each step of a flood. */
export function waterSurfaceRows(def: WaterDef): number[] {
  const rows = def.kind === "fixed" ? [def.surface] : def.kind === "tide" ? [def.low, def.high] : [...def.surfaces];
  return rows.filter((r, i) => rows.indexOf(r) === i);
}

/** The water a level gets: none unless the preview is on (the live game never has any). */
export function levelWater(levelWater: WaterDef | undefined, sandboxWater: WaterDef | undefined, preview: boolean): WaterDef | undefined {
  return preview ? (levelWater ?? sandboxWater) : undefined;
}

/** Is the water rising, falling, or still? (y-down: rising means the line moves up.) */
export function waterMotion(def: WaterDef, ms: number, step = 0, fromRow?: number): WaterMotion {
  return moment(def, ms, step, fromRow).motion;
}

/** The tide is about to come in: the end of the low hold. */
export function tideWarning(def: WaterDef, ms: number): boolean {
  if (def.kind !== "tide" || def.warnMs <= 0) return false;
  const p = wrap(ms, tideCycleMs(def));
  return p >= def.lowMs - def.warnMs && p < def.lowMs;
}

/** The tide's warning began between two clock readings (a rising edge: once per tide, for the rumble). */
export function tideWarningStarted(def: WaterDef, prevMs: number, nowMs: number): boolean {
  return !tideWarning(def, prevMs) && tideWarning(def, nowMs);
}

/** Is this point under water? Strictly below the line, in an open cell inside the map. */
export function isWaterAt(level: Level, surfaceY: number, x: number, y: number): boolean {
  if (!(y > surfaceY)) return false;
  const tx = Math.floor(x / TILE_SIZE);
  const ty = Math.floor(y / TILE_SIZE);
  if (ty < 0 || ty >= level.height) return false;
  return !isSolidTile(level, tx, ty);
}

/**
 * Does the water's tint cover this cell? Open cells, and hazard tiles such as thorns, whose art
 * doesn't fill its square: left untinted they'd sit in a lighter box as the tide moves.
 */
export function waterTintedCell(level: Level, tx: number, ty: number): boolean {
  if (!isSolidTile(level, tx, ty)) return true;
  const kind = level.tiles[ty]?.[tx];
  return !!kind && TILE_PROPS[kind].hazard;
}

/** How far below the surface this point is (px), or 0 if it isn't in water. */
export function waterDepthAt(level: Level, surfaceY: number, x: number, y: number): number {
  return isWaterAt(level, surfaceY, x, y) ? y - surfaceY : 0;
}

/** How a body sits in the water: the hook swim physics and swimmers read. */
export interface WaterContact {
  inWater: boolean;
  /** Px of the body below the surface (0…its height). */
  depth: number;
  /** Fraction of the body below the surface (0…1). */
  submerged: number;
}

export const NO_WATER: WaterContact = { inWater: false, depth: 0, submerged: 0 };

/** The part of a body below the line, if the middle of that part is open water. */
export function waterContact(level: Level, surfaceY: number, r: Rect): WaterContact {
  const height = r.bottom - r.top;
  const depth = Math.min(height, r.bottom - Math.max(r.top, surfaceY));
  if (height <= 0 || depth <= 0) return NO_WATER;
  if (!isWaterAt(level, surfaceY, (r.left + r.right) / 2, r.bottom - depth / 2)) return NO_WATER;
  return { inWater: true, depth, submerged: depth / height };
}

/** Level-design lint: what's wrong with this level's water (empty = fine). */
export function waterProblems(level: Level, def: WaterDef): string[] {
  const out: string[] = [];
  const inMap = (row: number, what: string) => {
    if (!(row >= 0 && row <= level.height)) out.push(`${what} surface row ${row} is outside the map (0…${level.height})`);
  };
  if (def.kind === "fixed") inMap(def.surface, "the");
  else if (def.kind === "tide") {
    inMap(def.low, "low tide's");
    inMap(def.high, "high tide's");
    if (def.high > def.low) out.push(`high tide (row ${def.high}) is below low tide (row ${def.low})`);
    if (!(def.lowMs >= 0 && def.highMs >= 0)) out.push("tide holds can't be negative");
    if (!(def.riseMs > 0 && def.fallMs > 0)) out.push("the tide needs time to rise and fall");
    if (!(def.warnMs === 0 || (def.warnMs > 0 && def.warnMs < def.lowMs))) out.push("the tide's warning must be shorter than the low hold (or 0)");
  } else {
    if (def.surfaces.length === 0) out.push("a stepped flood needs at least one step");
    def.surfaces.forEach((row, i) => inMap(row, `step ${i}'s`));
    if (!(def.moveMs > 0)) out.push("a stepped flood needs time to move");
  }
  return out;
}
