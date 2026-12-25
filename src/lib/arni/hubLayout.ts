/**
 * The living hub's layout and small rules (Arni 2 preview, Milestone 7.6):
 * where the missing-trophies and Best Times boards and the reserved furniture spots stand, the
 * ground babies roam over, where they can perch, and when a whip pets the
 * buddy. Pure: the scenes (HubBabies, TrophyBoard, Buddy) only draw it.
 */
import { DECORATIONS } from "./decorations.js";
import { LOWER_TY } from "./hubFloors.js";
import type { Level } from "./level/parseLevel.js";
import type { SaveData } from "./save.js";

const T = 64;

/** Where a fixed piece of hub scenery stands: centre x (px), size, and the row Arni stands on there. */
export interface HubSpot {
  id: string;
  x: number;
  width: number;
  height: number;
  groundTy: number;
}

/**
 * The missing-trophies board, a little right of the nest keeper: whip it,
 * pick a level, and it starts that level straight away.
 */
export const TROPHY_BOARD: HubSpot = { id: "trophyBoard", x: 27 * T, width: 128, height: 160, groundTy: LOWER_TY };

/**
 * The Best Times board, beside the trophy board (home): a big
 * stopwatch on a post. Whip it to see each level's best time, and share them
 * (TimesScene).
 */
export const TIME_BOARD: HubSpot = { id: "timeBoard", x: 29.875 * T, width: 112, height: 160, groundTy: LOWER_TY };

/**
 * Barnaby's Wish Book on its stand, between home and the baby rewards: whip
 * it to see every decoration there is, and how to win the ones still missing
 * (WishBookScene).
 */
export const WISH_STAND: HubSpot = { id: "wishStand", x: 35.25 * T, width: 96, height: 128, groundTy: LOWER_TY };

/**
 * Do the hub's mushrooms launch him? They sit in the floor he walks along
 * between home and the shop, so only landing on one (or jumping off it) does:
 * walking across never sends him upstairs by accident.
 */
export function hubSpringFires(o: { /** He was on the ground already last frame. */ wasGrounded: boolean; jump: boolean }): boolean {
  return !o.wasGrounded || o.jump;
}

/**
 * Reserved for Milestone 7.6's shop depth (E3): hub furniture the player buys
 * stands on these, and nothing else in the hub may overlap them (the spacing
 * test counts them): one beside the shop, one at home.
 */
export const FURNITURE_SPOTS: readonly HubSpot[] = [
  { id: "furniture1", x: 9.75 * T, width: 96, height: 128, groundTy: LOWER_TY },
  { id: "furniture2", x: 32.75 * T, width: 96, height: 128, groundTy: LOWER_TY },
];

/** The tile Arni stands on to use the board (and comes back to after closing it). */
export function boardSpot(): { tx: number; ty: number } {
  return { tx: Math.floor(TROPHY_BOARD.x / T), ty: TROPHY_BOARD.groundTy };
}

/** The tile Arni stands on to use the Best Times board (and comes back to after closing it). */
export function timeBoardSpot(): { tx: number; ty: number } {
  return { tx: Math.floor(TIME_BOARD.x / T), ty: TIME_BOARD.groundTy };
}

// ── The ground ──────────────────────────────────────────────────────

/** Tile kinds a baby can stand on. */
const SOLID = ["ground", "bounce"];

/**
 * The top of the ground at each tile column (px, y down): the first ground or
 * bounce tile from the top. Babies walk along it; the hub's upper floor is branches, so they keep to the lower one.
 */
export function surfaceRow(level: Level): number[] {
  const out: number[] = [];
  for (let tx = 0; tx < level.width; tx++) {
    let y = level.height * T;
    for (let ty = 0; ty < level.height; ty++) {
      const k = level.tiles[ty][tx];
      if (k && SOLID.indexOf(k) >= 0) {
        y = ty * T;
        break;
      }
    }
    out.push(y);
  }
  return out;
}

/** Where babies may walk: clear of the end walls (two tiles thick). */
export function roamBounds(level: Level): { left: number; right: number } {
  return { left: 3 * T, right: (level.width - 3) * T };
}

/** Where a baby first appears: up to `spread` px either side of the nest, kept inside the roam bounds (never in a wall). */
export function babyStartX(rand: () => number, nestX: number, spread: number, bounds: { left: number; right: number }): number {
  return Math.min(bounds.right, Math.max(bounds.left, nestX + (rand() * 2 - 1) * spread));
}

// ── Perches ─────────────────────────────────────────────────────────

export interface Perch {
  /** The decoration it sits on. */
  id: string;
  x: number;
  /** Feet y (px) once sitting on top. */
  y: number;
}

/**
 * Where a baby can sit: on top of every decoration downstairs this save has unlocked (the
 * swing hangs, so it has no top). Locked ones have a signpost, not a seat.
 */
export function perchSpots(unlocked: readonly string[]): Perch[] {
  const out: Perch[] = [];
  for (const d of DECORATIONS) {
    if (d.hang || d.groundTy !== LOWER_TY || unlocked.indexOf(d.id) < 0) continue;
    out.push({ id: d.id, x: d.x, y: (d.groundTy + 1) * T - d.height + 8 });
  }
  return out;
}

export interface RoamStep {
  /** Where to walk. */
  x: number;
  /** Feet y of a perch to climb onto there, or null to stay on the ground. */
  perchY: number | null;
  /** How long to stay put when there (ms). */
  waitMs: number;
}

/** Chance that a baby's next stop is a decoration it can sit on (when there is one). */
export const PERCH_CHANCE = 0.4;

/**
 * A baby's next stop (`rand` is 0..1, called a few times): a seat on an
 * unlocked decoration now and then, else anywhere along the valley's ground.
 */
export function roamStep(rand: () => number, bounds: { left: number; right: number }, perches: readonly Perch[]): RoamStep {
  if (perches.length && rand() < PERCH_CHANCE) {
    const p = perches[Math.floor(rand() * perches.length) % perches.length];
    return { x: p.x, perchY: p.y, waitMs: 2500 + rand() * 3500 };
  }
  return { x: bounds.left + rand() * (bounds.right - bounds.left), perchY: null, waitMs: 600 + rand() * 2400 };
}

// ── Petting the buddy ───────────────────────────────────────────────

/** How near the buddy must be to Arni (px) to pet it, and how long between pets. */
export const PET_REACH = { x: 150, y: 110 };
export const PET_COOLDOWN_MS = 700;

/** A WHIP press pets the buddy when it's close enough and wasn't just petted. */
export function shouldPet(o: { fresh: boolean; /** Another hub thing (door, nest, shop, board, jukebox, statue) took this press. */ usedElsewhere?: boolean; now: number; lastPetAt: number; arni: { x: number; y: number }; buddy: { x: number; y: number } }): boolean {
  if (!o.fresh || o.usedElsewhere || o.now - o.lastPetAt < PET_COOLDOWN_MS) return false;
  return Math.abs(o.arni.x - o.buddy.x) <= PET_REACH.x && Math.abs(o.arni.y - o.buddy.y) <= PET_REACH.y;
}

/** Decoration ids the save has unlocked (a thin wrapper so callers need not import both). */
export function unlockedIds(s: SaveData): string[] {
  return DECORATIONS.filter((d) => d.unlocked(s)).map((d) => d.id);
}
