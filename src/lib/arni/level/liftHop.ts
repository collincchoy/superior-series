/**
 * Can a chain of moving lifts be climbed with plain jumps? Vertical slabs have
 * no phase offset (see scenes/systems/Platforms.ts): every lift in a level
 * moves in lockstep, so the gap between two lifts never changes, and a jump
 * doesn't inherit the lift's speed. A hop from one lift to the next therefore
 * works only if the gap is under a plain jump's apex, with room to land.
 * Pure; used by tests.
 */
import { TILE_SIZE } from "../constants.js";
import { TUNING } from "../tuning.js";
import type { Level } from "./parseLevel.js";

/** Pixels of apex a hop needs beyond the gap, so it isn't a pixel-perfect jump. */
export const HOP_MARGIN_PX = 40;
/** Lifts this far apart sideways (tiles, edge to edge) are in the same chain. */
const CHAIN_REACH_TILES = 4;
const STEP = 1 / 60;

/** How high a plain jump rises (px): TUNING's jump speed and rising gravity, stepped at 60 Hz. */
export function plainJumpApexPx(): number {
  let vy = TUNING.jumpVelocity;
  let y = 0;
  for (let i = 0; i < 600 && vy > 0; i++) {
    vy -= TUNING.gravity * STEP;
    y += Math.max(vy, 0) * STEP;
  }
  return y;
}

export interface Lift {
  tx: number;
  ty: number;
}

/** Lifts grouped into chains (neighbours within reach sideways), each listed bottom to top. */
export function hopChains(level: Level): Lift[][] {
  const lifts = level.spawns.filter((s) => s.kind === "platformV").map((s) => ({ tx: s.tx, ty: s.ty }));
  lifts.sort((a, b) => b.ty - a.ty);
  const chains: Lift[][] = [];
  for (const l of lifts) {
    const c = chains.find((ch) => Math.abs(ch[ch.length - 1].tx - l.tx) <= CHAIN_REACH_TILES && ch[ch.length - 1].ty > l.ty);
    if (c) c.push(l);
    else chains.push([l]);
  }
  return chains;
}

export function hopChainProblems(level: Level): string[] {
  const reach = plainJumpApexPx() - HOP_MARGIN_PX;
  const out: string[] = [];
  for (const chain of hopChains(level))
    for (let i = 1; i < chain.length; i++) {
      const gap = (chain[i - 1].ty - chain[i].ty) * TILE_SIZE;
      if (gap > reach) out.push(`lift (${chain[i].tx}, ${chain[i].ty}) is ${gap} px above (${chain[i - 1].tx}, ${chain[i - 1].ty}); a plain jump reaches ${Math.floor(reach)} px`);
    }
  return out;
}
