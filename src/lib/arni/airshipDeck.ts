/**
 * The airship deck (the finale's stage 2; preview only): where the dressing goes, and the clouds
 * that rush past. Pure: the scene adapter (scenes/systems/DeckDressing.ts) only places images at
 * what this works out and calls `stepClouds` every frame.
 *
 * Hand-off to stage 3 (the balloon roof, D4d): the deck stage is `FINALE_STAGES[1]`. It has no
 * `endsAt` yet, so Sky Rex's phases 1–3 all play here as they always have; D4d gives it one (and adds
 * the roof stage after it), and the dressing is taken down by the hook's `exit` when it ends.
 */
import type { Arena } from "./arena.js";
import { TILE_SIZE, VIEW_WIDTH } from "./constants.js";

/** The stage hook that dresses the deck (a key of STAGE_HOOKS). */
export const DECK_HOOK = "deck";

export interface DeckDressing {
  /** Wooden hull planking from just under the deck's brass cap down the hull (a sideways-tiled strip). */
  hull: { x: number; y: number; width: number; height: number };
  /** A balustrade along the deck's surface (a sideways-tiled strip; its feet are the deck). */
  rail: { x: number; y: number; width: number; height: number };
  /** Masts standing on the deck (x is the middle, bottom is the deck surface); `flip` rigs the stays to the left. */
  masts: { x: number; bottom: number; flip: boolean }[];
  /** The balloon above the deck (x is its middle; the bottom edge is where its basket ropes end). */
  balloon: { x: number; bottom: number };
}

const MAST_FRACTIONS = [0.18, 0.5, 0.82] as const;
/**
 * The balloon's basket ropes end this far above the deck (px). The follow camera shows about 330px
 * above the deck, so this puts the balloon's belly and ropes at the top of the screen, behind the gantry ledges.
 */
const BALLOON_ABOVE_DECK = 2.75 * TILE_SIZE;

/** Where each piece of the deck's dressing goes, for an arena. The same every time. */
export function deckDressing(a: Arena): DeckDressing {
  const left = a.gateTx * TILE_SIZE;
  const width = (a.rightTx + 1 - a.gateTx) * TILE_SIZE;
  const deckY = (a.floorTy + 1) * TILE_SIZE;
  return {
    hull: { x: left, y: deckY + 16, width, height: 8 * TILE_SIZE },
    rail: { x: left, y: deckY - TILE_SIZE, width, height: TILE_SIZE },
    masts: MAST_FRACTIONS.map((f, i) => ({ x: left + Math.round(width * f), bottom: deckY, flip: i === MAST_FRACTIONS.length - 1 })),
    balloon: { x: left + Math.round(width / 2), bottom: deckY - BALLOON_ABOVE_DECK },
  };
}

// ── Clouds rushing past ─────────────────────────────────────────

/** How many clouds exist at once (a fixed pool: nothing is created while the fight runs). */
export const CLOUD_COUNT = 7;
/** The slowest cloud's speed (px/s): the ship is going fast. */
export const CLOUD_SPEED_MIN = 360;
/** A frame is never counted longer than this (ms): a tab coming back doesn't fling a cloud about. */
const MAX_STEP_MS = 100;

export interface CloudSlot {
  /** Screen position of the cloud's middle (the clouds don't scroll with the camera). */
  x: number;
  y: number;
  /** Leftward speed, px/s. */
  speed: number;
  scale: number;
  alpha: number;
  /** Which cloud art: 0 the puff, 1 the wisp. */
  variant: 0 | 1;
  /** Half its drawn width (px). */
  half: number;
}

// y, speed, scale, alpha, variant, start x (fraction of the screen): far clouds are small, pale and slow; near ones big and quick.
const CLOUD_TABLE: readonly (readonly [number, number, number, number, 0 | 1, number])[] = [
  [60, 380, 0.8, 0.55, 0, 0.05],
  [170, 560, 1.1, 0.7, 1, 0.3],
  [270, 420, 0.9, 0.6, 0, 0.55],
  [360, 760, 1.4, 0.8, 0, 0.8],
  [120, 880, 1.2, 0.75, 1, 0.95],
  [450, 480, 1.0, 0.65, 1, 0.4],
  [230, 640, 1.6, 0.85, 0, 0.15],
];
const CLOUD_ART_WIDTH: readonly [number, number] = [256, 192];

/** The pool, spread over the screen to begin with. */
export function makeCloudPool(): CloudSlot[] {
  return CLOUD_TABLE.map(([y, speed, scale, alpha, variant, at]) => ({
    x: Math.round(at * VIEW_WIDTH),
    y,
    speed,
    scale,
    alpha,
    variant,
    half: (CLOUD_ART_WIDTH[variant] * scale) / 2,
  }));
}

/**
 * Move every cloud left by its speed; one that has gone off the left comes back in from the right.
 * Changes the slots in place: nothing is allocated.
 */
export function stepClouds(pool: CloudSlot[], dtMs: number): void {
  const dt = Math.min(dtMs, MAX_STEP_MS) / 1000;
  for (let i = 0; i < pool.length; i++) {
    const s = pool[i];
    s.x -= s.speed * dt;
    const span = VIEW_WIDTH + 4 * s.half;
    while (s.x < -2 * s.half) s.x += span;
  }
}
