import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { emptyInput, type PlayerInput } from "../../lib/arni/input.js";
import type { Level } from "../../lib/arni/level/parseLevel.js";
import { initialPlayer, stepPlayer } from "../../lib/arni/player.js";
import { swirlRideAt } from "../../lib/arni/swirl.js";

/** Half of Arni's standing width, half his height, and how tall the thorns' hitbox is (Blocks.ts). */
const HALF_W = 22;
const HALF_H = 39;
const THORN_HEIGHT = 28;
const STEP_MS = 16;
/** How long a "coast" just rides before holding RIGHT again. */
const COAST_MS = 5000;

/** What a player does with RIGHT in the air: keeps holding it, lets go (and rides round for five seconds before going on), or taps it. */
export type Steer = "hold" | "coast" | "tap";

export interface Gap {
  /** First and last thorn column. */
  from: number;
  to: number;
  /** The street's surface row (the thorns' row). */
  ty: number;
}

/** The first run of thorns in a level. */
export function firstThornGap(level: Level): Gap {
  for (let ty = 0; ty < level.height; ty++) {
    const from = level.tiles[ty].indexOf("thorns");
    if (from < 0) continue;
    let to = from;
    while (level.tiles[ty][to + 1] === "thorns") to++;
    return { from, to, ty };
  }
  throw new Error("no thorns");
}

/**
 * Runs Arni's own step (player.ts) right across a thorn gap, through the level's
 * swirls and onto its one-way branches: a run-up from the street, one jump
 * `jumpTilesBefore` the edge (null: he just walks in), held `holdMs`; from a
 * branch he runs on and jumps again near its end. True if he lands on the far side.
 */
export function crossesGap(level: Level, gap: Gap, jumpTilesBefore: number | null, holdMs: number, steer: Steer): boolean {
  const street = gap.ty * T;
  const left = gap.from * T;
  const right = (gap.to + 1) * T;
  const thornTop = street + T - THORN_HEIGHT;
  const isBranch = (tx: number, ty: number) => level.tiles[ty]?.[tx] === "branch";
  let x = left - 7 * T;
  let y = street;
  let s = initialPlayer();
  let grounded = true;
  let jumpUntil = -1;
  let tookOff = jumpTilesBefore === null;
  for (let t = 0; t < 9000; t += STEP_MS) {
    if (grounded && x - HALF_W > right) return true;
    if (y > thornTop && x + HALF_W > left && x - HALF_W < right) return false;
    if (grounded) {
      const onBranch = y < street - 1;
      const branchEnds = onBranch && !isBranch(Math.floor((x + T * 0.75) / T), Math.round(y / T));
      if ((!tookOff && !onBranch && jumpTilesBefore !== null && x >= left - jumpTilesBefore * T) || branchEnds) {
        tookOff = true;
        jumpUntil = t + holdMs;
      }
    }
    const input = { ...emptyInput(), right: grounded || steer === "hold" || (steer === "tap" && t % 600 < 300) || (steer === "coast" && t > COAST_MS), jump: t < jumpUntil };
    const swirl = swirlRideAt(level.swirls, x, y - HALF_H) ?? undefined;
    s = stepPlayer(s, input, { grounded, canStand: true, vx: s.vx, vy: s.vy, swirl }, STEP_MS).state;
    const fromY = y;
    x += (s.vx * STEP_MS) / 1000;
    y += (s.vy * STEP_MS) / 1000;
    grounded = false;
    if (s.vy >= 0) {
      for (let ty = Math.max(0, Math.floor(fromY / T)); ty <= gap.ty; ty++) {
        const top = ty * T;
        if (fromY > top + 1 || y < top) continue;
        const a = Math.floor((x - HALF_W) / T);
        const b = Math.floor((x + HALF_W) / T);
        const stands = ty === gap.ty ? a < gap.from || b > gap.to : isBranch(a, ty) || isBranch(b, ty);
        if (!stands) continue;
        y = top;
        grounded = true;
        break;
      }
    }
    // The pit's walls.
    if (y > street + 1) x = Math.min(Math.max(x, left + HALF_W), right - HALF_W);
  }
  return false;
}

/** How many of a spread of takeoffs (0–3 tiles early, a tap to a full jump) make it across, 0–1. */
export function gapSuccess(level: Level, gap: Gap, steer: Steer): number {
  let ok = 0;
  let tries = 0;
  for (let before = 0; before <= 3; before += 0.25)
    for (const holdMs of [60, 120, 200, 350]) {
      tries++;
      if (crossesGap(level, gap, before, holdMs, steer)) ok++;
    }
  return ok / tries;
}

/**
 * A free run through a level's swirls, on its street and one-way branches: `keys` sees where Arni is
 * (tiles: x of his middle, y of his feet) and says what he holds. Returns every step.
 */
export function rideThrough(level: Level, fromX: number, ms: number, keys: (at: RideStep) => Partial<PlayerInput>): RideStep[] {
  const street = (level.height - 2) * T;
  let x = fromX * T;
  let y = street;
  let s = initialPlayer();
  let at: RideStep = { t: 0, x: fromX, y: y / T, grounded: true };
  const path: RideStep[] = [];
  for (let t = STEP_MS; t <= ms; t += STEP_MS) {
    const swirl = swirlRideAt(level.swirls, x, y - HALF_H) ?? undefined;
    s = stepPlayer(s, { ...emptyInput(), ...keys(at) }, { grounded: at.grounded, canStand: true, vx: s.vx, vy: s.vy, swirl }, STEP_MS).state;
    const fromY = y;
    x += (s.vx * STEP_MS) / 1000;
    y += (s.vy * STEP_MS) / 1000;
    let grounded = false;
    if (s.vy >= 0) {
      for (let ty = 0; ty <= level.height - 2 && !grounded; ty++) {
        if (fromY > ty * T + 1 || y < ty * T) continue;
        const under = [x - HALF_W, x + HALF_W].map((px) => level.tiles[ty]?.[Math.floor(px / T)]);
        if (ty * T !== street && !under.some((k) => k === "branch")) continue;
        y = ty * T;
        grounded = true;
      }
    }
    at = { t, x: x / T, y: y / T, grounded };
    path.push(at);
  }
  return path;
}

export interface RideStep {
  t: number;
  x: number;
  y: number;
  grounded: boolean;
}

/** Does any step of the path touch the cell at (tx, ty)? */
export function touches(path: readonly RideStep[], tx: number, ty: number): boolean {
  const w = HALF_W / T;
  const h = (2 * HALF_H) / T;
  return path.some((p) => p.x + w > tx && p.x - w < tx + 1 && p.y > ty && p.y - h < ty + 1);
}
