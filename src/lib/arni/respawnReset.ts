/**
 * Calm respawns: when Arni respawns at the start or a checkpoint, the living minions near the spot
 * go back to their placed position, asleep (preview only). Which ones is decided here; the scene
 * (Enemies.resetNear) applies it.
 */
import { overlaps, type Rect } from "./combat.js";
import { TILE_SIZE } from "./constants.js";
import { AI, type MinionKind } from "./enemyAi.js";
import { CALM_MS } from "./level/calmLint.js";

/**
 * The fastest a minion of each kind moves (px/s), mid-charge included: an awake foe that is already
 * charging covers this much ground in CALM_MS. A Record, so a new kind must be given a number here.
 */
export const TOP_SPEED: Record<MinionKind, number> = {
  bunchling: AI.bunchling.speed,
  peelback: Math.max(AI.peelback.patrolSpeed, AI.peelback.chargeSpeed),
  bruiser: Math.max(AI.bruiser.speed, AI.bruiser.angrySpeed),
  spotter: 0,
  mush: AI.mush.speed,
  miniMush: AI.miniMush.speed,
  crownie: AI.crownie.speed,
  frostling: Math.max(AI.frostling.walkSpeed, AI.frostling.slideSpeed),
  snowpeel: 0,
  billyRam: Math.max(AI.billyRam.walkSpeed, AI.billyRam.chargeSpeed),
  screamer: 0,
  fainter: AI.fainter.walkSpeed,
  kid: AI.kid.speed,
  peelShark: Math.max(AI.peelShark.swimSpeed, AI.peelShark.lungeSpeed),
  puffnana: AI.puffnana.walkSpeed,
  bananacopter: AI.bananacopter.speed,
  balloonBunch: 0,
  pirate: Math.max(AI.pirate.speed, AI.pirate.slashSpeed),
};

/** Tiles a minion of `kind` covers in CALM_MS at its top speed. */
export function reachTiles(kind: MinionKind): number {
  return (TOP_SPEED[kind] * CALM_MS) / 1000 / TILE_SIZE;
}

/** Spare tiles on top of the fastest reach (a foe is hurtful a little before it arrives). */
const RESET_MARGIN_TILES = 2;

/**
 * Minions within this many tiles of the respawn spot are reset: further than the fastest minion can
 * cover in CALM_MS, so none can be awake and out of the ring yet reach an idle Arni in the calm window.
 */
export const RESET_TILES = Math.ceil(Math.max(...Object.keys(TOP_SPEED).map((k) => reachTiles(k as MinionKind)))) + RESET_MARGIN_TILES;

export interface ResetCandidate {
  /** Where it is now (px, centre x and feet y). */
  x: number;
  y: number;
  /** Where the level map placed it (px); null for summons and splits, which have no placed spot. */
  placedAt: { x: number; y: number } | null;
  /** Its body box if it stood on its placed spot. */
  placedRect: Rect;
  /** Not defeated and not removed. */
  alive: boolean;
  /** A fainted goat: it lies stiff as a platform and is harmless. */
  fainted: boolean;
}

export interface ResetContext {
  preview: boolean;
  /** Arni's box after the respawn. */
  arni: Rect;
  /** The boss arena's x span (px) while its fight is on; null otherwise. */
  arena: { left: number; right: number } | null;
}

/** Indices of the candidates that reset. */
export function minionsToReset(spot: { x: number; y: number }, cands: readonly ResetCandidate[], ctx: ResetContext): number[] {
  const out: number[] = [];
  if (!ctx.preview) return out;
  const range = RESET_TILES * TILE_SIZE;
  const near = (p: { x: number; y: number }): boolean => Math.abs(p.x - spot.x) <= range && Math.abs(p.y - spot.y) <= range;
  const inArena = (x: number): boolean => ctx.arena !== null && x >= ctx.arena.left && x <= ctx.arena.right;
  cands.forEach((c, i) => {
    if (!c.alive || c.fainted || !c.placedAt) return;
    if (!near(c) && !near(c.placedAt)) return;
    if (inArena(c.x) || inArena(c.placedAt.x)) return;
    if (overlaps(c.placedRect, ctx.arni)) return;
    out.push(i);
  });
  return out;
}
