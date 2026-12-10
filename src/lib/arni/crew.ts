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
import type { AiMode, MinionKind } from "./enemyAi.js";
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
  bossGapTiles: 2.5,
  spacingTiles: 2,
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

/**
 * Up to `count` places to land, on the arena's floor with deck under them and
 * either side (never over the hold or a pit), clear of Arni and the Captain
 * and of each other. `rand` picks among what's left. Fewer (or none) if the
 * deck has no room.
 */
export function crewLandings(level: Level, arena: Arena, arniX: number, bossX: number, count: number, rand: () => number): Landing[] {
  const floorRow = arena.floorTy + 1;
  const landY = floorRow * T;
  const spots: number[] = [];
  for (let tx = arena.leftTx + 1; tx <= arena.rightTx - 1; tx++) {
    if (isSolidTile(level, tx - 1, floorRow) && isSolidTile(level, tx, floorRow) && isSolidTile(level, tx + 1, floorRow) && !isSolidTile(level, tx, arena.floorTy)) spots.push((tx + 0.5) * T);
  }
  const out: Landing[] = [];
  const chosen: number[] = [];
  for (let n = 0; n < count; n++) {
    let pool = spots.filter((x) => Math.abs(x - arniX) >= CREW.arniGapTiles * T && Math.abs(x - bossX) >= CREW.bossGapTiles * T && chosen.every((c) => Math.abs(x - c) >= CREW.spacingTiles * T));
    // Nowhere clear of Arni: still never on top of him, but let it come close.
    if (pool.length === 0) pool = spots.filter((x) => Math.abs(x - arniX) >= T && Math.abs(x - bossX) >= CREW.bossGapTiles * T && chosen.every((c) => Math.abs(x - c) >= CREW.spacingTiles * T));
    if (pool.length === 0) break;
    const x = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
    chosen.push(x);
    out.push({ x, landY });
  }
  return out;
}

/** The frame a banana pirate wears in this pose (null: not a pirate). */
export function pirateTexture(kind: MinionKind, mode: AiMode): PlantainArtKey | null {
  if (kind !== "pirate") return null;
  return mode === "windup" || mode === "charge" ? PLANTAIN_ART.pirateSlash : PLANTAIN_ART.pirate;
}
