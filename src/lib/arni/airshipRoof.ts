/**
 * The balloon roof (the finale's stage 3; preview only): where the dressing goes and how the balloon
 * pops. Pure: the scene adapter (scenes/systems/RoofDressing.ts) only places images at what this works
 * out. The clouds rushing past are the deck's (airshipDeck.ts: `makeCloudPool`, `stepClouds`).
 *
 * The roof is the second arena of w5-5, high above the deck: one screen wide, so the camera move up to
 * it (bossStages.ts `stageCameraTarget`) shows the whole dome. Its floor is a solid slab three tiles
 * thick, so there is no edge to fall off and onto the deck. Phase 3 is the sky duel (skyRex.ts): Rex on
 * a rocket pack, and a jet pack for Arni over the spot where he lands. On the last blow Rex's pack cuts out,
 * he crashes into the balloon and pops it, then the ending plays as it always has.
 */
import type { Arena } from "./arena.js";
import { TILE_SIZE } from "./constants.js";
import type { Level } from "./level/parseLevel.js";

/** The stage hook that dresses the roof (a key of STAGE_HOOKS). */
export const ROOF_HOOK = "roof";

/** The floor slab under the roof's floor row is this many tiles thick (the level rows are tested against it). */
export const ROOF_SLAB_ROWS = 3;

/** The dome is this tall (px): the balloon's crown, seen against the sky. */
export const ROOF_DOME_HEIGHT = 420;

export interface RoofDressing {
  /** The balloon's crown behind the fight: it stands on the floor line and spans the arena (x is its left edge). */
  dome: { x: number; bottom: number; width: number; height: number };
  /** Balloon fabric over the floor slab (a tiled strip). */
  fabric: { x: number; y: number; width: number; height: number };
}

/** Where each piece of the roof's dressing goes, for an arena. The same every time. */
export function roofDressing(a: Arena): RoofDressing {
  const left = a.gateTx * TILE_SIZE;
  const width = (a.rightTx + 1 - a.gateTx) * TILE_SIZE;
  const floorTop = (a.floorTy + 1) * TILE_SIZE;
  return {
    dome: { x: left, bottom: floorTop, width, height: ROOF_DOME_HEIGHT },
    fabric: { x: left, y: floorTop, width, height: ROOF_SLAB_ROWS * TILE_SIZE },
  };
}

// ── The pop ────────────────────────────────────────────────────

/** How long the pop's scraps take to fly off (ms). */
export const POP_MS = 900;
/** How many scraps of balloon fly out (a fixed set, made with the dressing). */
export const SCRAP_COUNT = 8;

export interface Scrap {
  /** Where it ends up, relative to where it starts (the dome's middle), px. */
  dx: number;
  dy: number;
  /** How far it spins on the way (degrees). */
  angle: number;
  /** Ms before it flies. */
  delay: number;
}

const SCRAPS: readonly Scrap[] = [
  { dx: -520, dy: -140, angle: -300, delay: 0 },
  { dx: 520, dy: -170, angle: 280, delay: 0 },
  { dx: -300, dy: -260, angle: -200, delay: 40 },
  { dx: 330, dy: -230, angle: 240, delay: 40 },
  { dx: -140, dy: 180, angle: -360, delay: 80 },
  { dx: 160, dy: 220, angle: 320, delay: 80 },
  { dx: -420, dy: 120, angle: -180, delay: 120 },
  { dx: 440, dy: 90, angle: 200, delay: 120 },
];

/** Where each scrap flies. A constant table: the same objects every call. */
export function scrapPlan(): readonly Scrap[] {
  return SCRAPS;
}

// ── The cheering crew ──────────────────────────────────────────

/** At most this many babies cheer on the roof (old iPads), besides Rocco's egg. */
export const MAX_CHEER_BABIES = 4;

export interface CrewSpot {
  kind: "egg" | "baby";
  /** Where it stands: its middle and its feet. */
  x: number;
  bottom: number;
}

/** Where the cheering crew stands on the roof: Rocco's egg in the middle, the babies out toward the two ends, always the same. */
export function roofCrewSpots(a: Arena, babies: number): CrewSpot[] {
  const left = a.gateTx * TILE_SIZE;
  const width = (a.rightTx + 1 - a.gateTx) * TILE_SIZE;
  const bottom = (a.floorTy + 1) * TILE_SIZE;
  const at = (f: number) => Math.round(left + width * f);
  const out: CrewSpot[] = [{ kind: "egg", x: at(0.5), bottom }];
  // Outermost first on the left, then the right, then in a step.
  const fractions = [0.3, 0.7, 0.4, 0.6];
  for (let i = 0; i < Math.min(babies, MAX_CHEER_BABIES); i++) out.push({ kind: "baby", x: at(fractions[i]), bottom });
  return out;
}

/** The sign over the roof's jet pack amber, until Arni has the pack. */
export const JET_SIGN = "You can fly too!\nBump it! ⬇";

/** Where that sign goes: centred over the arena's jet pack amber, its bottom edge at `bottom` (px); null if there is none. */
export function jetSignSpot(level: Pick<Level, "amberContents">, a: Arena): { x: number; bottom: number } | null {
  for (const key of Object.keys(level.amberContents)) {
    const [tx, ty] = key.split(",").map(Number);
    if (level.amberContents[key] !== "jetpack" || tx < a.leftTx || tx > a.rightTx || ty > a.floorTy) continue;
    return { x: (tx + 0.5) * TILE_SIZE, bottom: ty * TILE_SIZE - 14 };
  }
  return null;
}
