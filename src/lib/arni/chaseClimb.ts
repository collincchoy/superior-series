import { APPROACH_LOSS_MS, ESCAPE_MARGIN_PX, type ChaseDef } from "./chase.js";
import { TILE_SIZE } from "./constants.js";
import { worstUpdraftEscapeMs } from "./level/updraftLint.js";
import type { Level } from "./level/parseLevel.js";
import { TUNING } from "./tuning.js";
import { windZones } from "./wind.js";

/**
 * A climb inside a chase (Arni 2 preview only, the Airship Chase's rigging):
 * the front still comes from the left at its own speed while Arni goes up, so
 * every pause on the way up (an updraft carries him straight up, with no
 * progress to the right) lets it gain. This walks a chase's route across a
 * stretch of columns and reports the thinnest lead (px between the front and
 * Arni) a kid would have, so a level can keep it fair.
 */
export const CLIMB = {
  /** How much of his run speed he keeps on yardarms (hops, gaps, hooks to jump); steps up are jumps, and a kid is slower than Arni at his best. */
  pace: 0.75,
} as const;

export interface ClimbLead {
  /** The least lead (px) at any point on the route, after the worst updraft escape. */
  minLeadPx: number;
  /** Column where it is thinnest. */
  atCol: number;
  /** Lead (px) when he steps onto the last column. */
  endLeadPx: number;
}

/**
 * The lead on a route from column `fromCol` to `toCol`. He starts with the most lead the chase allows
 * (`maxGapPx`) less what a kid loses on the approach (APPROACH_LOSS_MS at the chase's speed), and loses as much again at the foot of each updraft. Walking he
 * keeps `CLIMB.pace` of his run speed, gaining on a slower front (never more than `maxGapPx`); at the
 * foot of each updraft he stands in it for the worst simulated escape (every gust phase, with or without a jump,
 * steady when the chase's updrafts are), and the front gains all that time.
 */
export function climbLead(level: Level, def: ChaseDef, fromCol: number, toCol: number): ClimbLead {
  const steady = def.steadyUpdrafts === true;
  const walkPxPerMs = (TUNING.runSpeed * CLIMB.pace) / 1000;
  const frontPxPerMs = def.speed / 1000;
  const footCols: Record<number, number> = {};
  for (const z of windZones(level)) if (z.dir === "up") footCols[z.left / TILE_SIZE] = worstUpdraftEscapeMs(level, z, steady);
  const lossPx = (def.speed * APPROACH_LOSS_MS) / 1000;
  let lead = def.maxGapPx - lossPx;
  let minLeadPx = lead;
  let atCol = fromCol;
  for (let col = fromCol; col <= toCol; col++) {
    const stand = footCols[col];
    if (stand !== undefined) {
      // a kid loses APPROACH_LOSS_MS on the way to the foot (foes, a missed jump), then stands in the updraft
      lead = Math.min(lead, def.maxGapPx) - lossPx - frontPxPerMs * stand;
      if (lead < minLeadPx) {
        minLeadPx = lead;
        atCol = col;
      }
    }
    const ms = TILE_SIZE / walkPxPerMs;
    lead = Math.min(def.maxGapPx, lead + (walkPxPerMs - frontPxPerMs) * ms);
    if (lead < minLeadPx) {
      minLeadPx = lead;
      atCol = col;
    }
  }
  return { minLeadPx, atCol, endLeadPx: lead };
}

/** Why a climb isn't fair: the lead drops under the escape margin somewhere on the route (empty = fine). */
export function climbProblems(level: Level, def: ChaseDef, fromCol: number, toCol: number): string[] {
  const r = climbLead(level, def, fromCol, toCol);
  if (r.minLeadPx >= ESCAPE_MARGIN_PX) return [];
  return [`on the climb from column ${fromCol} to ${toCol} the lead falls to ${Math.round(r.minLeadPx)} px at column ${r.atCol}, under the ${ESCAPE_MARGIN_PX} px margin`];
}
