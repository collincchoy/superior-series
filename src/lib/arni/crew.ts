/**
 * Captain Plantain's crew (Arni 2 preview only): in phase 2 banana pirates
 * swing in on ropes, drop onto the deck and go for Arni while he keeps
 * firing. Pure rules: the rope's swing, where a pirate may land and which
 * frame it wears. The scene (scenes/systems/Swings.ts) draws it and hands
 * the landed pirate to Enemies as a boss summon (so it never drops a Lucky
 * Amber and never counts for All baddies, like Rex's minion call).
 */
import type { Arena } from "./arena.js";
import { TILE_SIZE as T } from "./constants.js";
import { AI, type AiMode, type MinionKind } from "./enemyAi.js";
import { isSolidTile } from "./level/collision.js";
import type { Level } from "./level/parseLevel.js";
import { PLANTAIN_ART, type PlantainArtKey } from "./plantainArt.js";

export const CREW = {
  /** The rope's length from its pivot (up in the rigging, out of sight) to the pirate's hands. */
  ropeTiles: 9,
  /** How far out to the side the swing starts (radians from hanging straight down). */
  startAngle: 0.72,
  /** From the start of the swing to the bottom of the arc, where the pirate lets go. */
  swingMs: 1100,
  /** The hands to the feet of a pirate hanging on the rope (px). */
  hangPx: 62,
  /** How far above the deck his feet are when he lets go (a short drop). */
  hoverPx: 34,
  /** A pirate lands at least this far (tiles) from Arni and from the Captain, and from another landing. */
  arniGapTiles: 2,
  bossGapTiles: 1.5,
  spacingTiles: 2,
  /** A pirate waits this far (px) behind one in front of it, and looks this far ahead for one. */
  crowdGapPx: AI.pirate.crowdGapPx,
  crowdLookPx: AI.pirate.crowdLookPx,
} as const;

export interface SwingSpec {
  landX: number;
  landY: number;
  /** +1: swings in from the left, -1: from the right. */
  side: 1 | -1;
  pivotX: number;
  pivotY: number;
  ropeLen: number;
  swingMs: number;
}

/** A swing that lets go at (`landX`, `landY` - hover - hang) and drops onto the deck at `landY`. */
export function swingSpec(landX: number, landY: number, side: 1 | -1): SwingSpec {
  const ropeLen = CREW.ropeTiles * T;
  const handsAtBottom = landY - CREW.hoverPx - CREW.hangPx;
  return { landX, landY, side, pivotX: landX, pivotY: handsAtBottom - ropeLen, ropeLen, swingMs: CREW.swingMs };
}

export interface SwingPose {
  /** The pirate's hands (where the rope ends). */
  x: number;
  y: number;
  /** The rope's angle from hanging straight down (x = pivot + length * sin(angle)). */
  angle: number;
  /** The swing has reached the bottom: time to let go. */
  done: boolean;
}

/** The swing `ms` in: a pendulum eased from out to the side down to the bottom of the arc (clamped to the swing). */
export function swingPose(spec: SwingSpec, ms: number): SwingPose {
  const u = Math.max(0, Math.min(1, ms / spec.swingMs));
  const angle = -spec.side * CREW.startAngle * Math.cos((Math.PI / 2) * u);
  return { x: spec.pivotX + spec.ropeLen * Math.sin(angle), y: spec.pivotY + spec.ropeLen * Math.cos(angle), angle, done: u >= 1 };
}

/** Swing in from the side of the arena the landing is nearer to (edges in px). */
export function swingSide(landX: number, arenaLeft: number, arenaRight: number): 1 | -1 {
  return landX < (arenaLeft + arenaRight) / 2 ? 1 : -1;
}

export interface Landing {
  x: number;
  /** The deck's surface (px). */
  landY: number;
}

/** The run of solid deck (px, left and right edge) under x in the arena's floor row, or null where there is none (over the hold). */
export function deckSegment(level: Level, arena: Arena, x: number): { left: number; right: number } | null {
  const row = arena.floorTy + 1;
  let tx = Math.floor(x / T);
  if (tx < arena.leftTx || tx > arena.rightTx || !isSolidTile(level, tx, row)) return null;
  let l = tx;
  let r = tx;
  while (l - 1 >= arena.leftTx && isSolidTile(level, l - 1, row)) l--;
  while (r + 1 <= arena.rightTx && isSolidTile(level, r + 1, row)) r++;
  return { left: l * T, right: (r + 1) * T };
}

/** The deck segment Arni is on; over the hold (or a gap), the nearest one. */
export function arniDeck(level: Level, arena: Arena, arniX: number): { left: number; right: number } | null {
  const here = deckSegment(level, arena, arniX);
  if (here) return here;
  let best: { left: number; right: number } | null = null;
  let bestD = Infinity;
  for (let tx = arena.leftTx; tx <= arena.rightTx; tx++) {
    const d = Math.abs((tx + 0.5) * T - arniX);
    if (d < bestD && isSolidTile(level, tx, arena.floorTy + 1)) {
      bestD = d;
      best = deckSegment(level, arena, (tx + 0.5) * T);
    }
  }
  return best;
}

/**
 * Up to `count` places to land, on the deck segment Arni is on (a pirate never
 * crosses the hold, so it must land where it can reach him), with deck under
 * them and either side, clear of Arni and the Captain and of each other.
 * `rand` picks among what's left. Fewer (or none: skip the swing) if his deck
 * has no room.
 */
export function crewLandings(level: Level, arena: Arena, arniX: number, bossX: number, count: number, rand: () => number): Landing[] {
  const floorRow = arena.floorTy + 1;
  const landY = floorRow * T;
  const deck = arniDeck(level, arena, arniX);
  if (!deck) return [];
  const spots: number[] = [];
  for (let tx = arena.leftTx + 1; tx <= arena.rightTx - 1; tx++) {
    const x = (tx + 0.5) * T;
    if (x < deck.left || x > deck.right) continue;
    if (isSolidTile(level, tx - 1, floorRow) && isSolidTile(level, tx, floorRow) && isSolidTile(level, tx + 1, floorRow) && !isSolidTile(level, tx, arena.floorTy)) spots.push(x);
  }
  const out: Landing[] = [];
  const chosen: number[] = [];
  for (let n = 0; n < count; n++) {
    const pool = spots.filter((x) => Math.abs(x - arniX) >= CREW.arniGapTiles * T && Math.abs(x - bossX) >= CREW.bossGapTiles * T && chosen.every((c) => Math.abs(x - c) >= CREW.spacingTiles * T));
    if (pool.length === 0) break;
    const x = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
    chosen.push(x);
    out.push({ x, landY });
  }
  return out;
}

/**
 * How many pirates count toward the crew's cap: the ones on Arni's deck (the
 * nearer deck when he is over the hold, as landings pick it: one across the
 * hold can't reach him) plus `pending` still on their ropes.
 */
export function crewOnDeck(level: Level, arena: Arena, arniX: number, pirateXs: readonly number[], pending: number): number {
  const deck = arniDeck(level, arena, arniX);
  let n = pending;
  if (deck) for (const x of pirateXs) if (x >= deck.left && x < deck.right) n++;
  return n;
}

/**
 * The gap (px) to the nearest pirate in front of one at `x` walking `facing`
 * (within `crowdLookPx`), or undefined: it waits `crowdGapPx` behind that one,
 * so pirates stopped at the same edge or wall queue up instead of stacking.
 */
export function crowdAhead(x: number, facing: 1 | -1, others: readonly number[]): number | undefined {
  let best: number | undefined;
  for (const o of others) {
    const d = (o - x) * facing;
    if (d > 0.5 && d <= CREW.crowdLookPx && (best === undefined || d < best)) best = d;
  }
  return best;
}

/** The frame a banana pirate wears in this pose (null: not a pirate). */
export function pirateTexture(kind: MinionKind, mode: AiMode): PlantainArtKey | null {
  if (kind !== "pirate") return null;
  return mode === "windup" || mode === "charge" ? PLANTAIN_ART.pirateSlash : PLANTAIN_ART.pirate;
}
