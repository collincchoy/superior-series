/**
 * The calm-spot lint (Arni 2 preview). After a respawn Arni has 1.2 s of grace; a kid who then pauses to look
 * around must not be hurt within `CALM_MS` of arriving at the start or a checkpoint. A pure check over a parsed
 * level, built from enemyAi.ts's real numbers (speeds, sight, wake and timing) and deliberately a little
 * pessimistic: foes are judged as if they faced the spot (placed minions face left, but they turn at walls).
 *
 *   - Walkers (bunchling, kid, bruiser, mush, frostling, puffnana): the tiles of floor they cover in `CALM_MS`
 *     at their speed, over unbroken floor with no wall between. A bunchling does not see ledges, so it may
 *     also drop off an edge and walk on; a frostling on ice slides far and fast.
 *   - Chargers (peelback, Billy Ram): they walk until they see Arni (sight tiles, same floor row), wind up, then
 *     dash; the whole walk + windup + dash must fit.
 *   - Throwers (spotter, snowpeel): wake within 8 x 6 tiles, lob a peel or snowball after their first-throw delay
 *     that lands where Arni stood; only solid tiles on its arc stop it.
 *   - Flyers: a crownie shoots along a clear straight line from within sight; a Bananacopter patrols
 *     `rangeTiles` either side of home; a Balloon Bunch hangs in place.
 *   - Nothing at all (a harmful foe) is placed within `NEAR_SPAWN_TILES` of the spot, and no icicle hangs over it.
 */
import { TILE_SIZE as T } from "../constants.js";
import { AI } from "../enemyAi.js";
import { ICICLE } from "../icicles.js";
import { SNOWBALL } from "../snowball.js";
import { TILE_PROPS } from "./legend.js";
import type { Level } from "./parseLevel.js";

/** How long an idle Arni must be safe after arriving at a spot (ms). */
export const CALM_MS = 3000;

/** No harmful foe may be placed this many tiles or closer (either axis) to a spot. */
export const NEAR_SPAWN_TILES = 2;

/** A lobbed peel's flight (mirrors Enemies.ts: PEEL_GRAVITY and PEEL_FLIGHT_MS; that file needs Phaser, so the numbers are copied). */
const PEEL_GRAVITY = 1500;
const PEEL_FLIGHT_MS = 950;

/**
 * Foes that are awake have wandered: a walker patrols its whole floor run and a charger is lured toward where
 * Arni stood (he parks a few tiles past the checkpoint, they come at him, and he respawns behind them). So a
 * charger on the spot's floor run is measured from this many tiles nearer than where it was placed (`WALKER_WANDER_TILES` for a plain walker).
 */
export const WANDER_TILES = 6;

/** A plain walker only drifts along its patrol (it does not chase), so it is judged this many tiles nearer than placed. */
export const WALKER_WANDER_TILES = 3;

/** How far a crownie flies from where it was placed (70 px/s for one 2.2 s leg), in tiles. */
const CROWNIE_LEG_TILES = 2;

/** Touching distance between a foe's and Arni's middles (tiles): their bodies' half widths together. */
const CONTACT_TILES = 0.75;

/** Every spawn kind that can hurt Arni (a fainting goat can't, and a Screamer only shoves, but neither belongs on a spot). */
const HARMFUL: readonly string[] = [
  "bunchling", "peelback", "bruiser", "spotter", "mush", "crownie", "frostling", "snowpeel",
  "billyRam", "screamer", "kid", "peelShark", "puffnana", "bananacopter", "balloonBunch",
];

/** Walkers: px/s along the floor. */
const WALK_SPEED: Partial<Record<string, number>> = {
  bunchling: AI.bunchling.speed,
  kid: AI.kid.speed,
  bruiser: AI.bruiser.speed,
  mush: AI.mush.speed,
  frostling: AI.frostling.walkSpeed,
  puffnana: AI.puffnana.walkSpeed,
};

/** The most tiles a frostling's slide covers in `CALM_MS` (it accelerates to `slideSpeed`). */
function slideTiles(ms: number): number {
  const A = AI.frostling;
  const tAcc = A.slideSpeed / A.slideAccel;
  const t = ms / 1000;
  const px = t <= tAcc ? 0.5 * A.slideAccel * t * t : 0.5 * A.slideAccel * tAcc * tAcc + A.slideSpeed * (t - tAcc);
  return px / T;
}

/** Tiles a walker at `speed` covers in `ms` (and still touches Arni on arrival: the contact reach is added). */
function walkTiles(speed: number, ms: number): number {
  return (speed * ms) / 1000 / T + CONTACT_TILES;
}

/** A charger: walks (`walkSpeed`) until Arni is within `sight` tiles, winds up for `windupMs`, then dashes at `dashSpeed`. Can it reach him from `d` tiles within `ms`? */
function chargerReaches(d: number, ms: number, sight: number, walkSpeed: number, windupMs: number, dashSpeed: number): boolean {
  const walk = Math.max(0, d - sight);
  const dash = Math.min(d, sight) - CONTACT_TILES;
  const t = ((walk * T) / walkSpeed) * 1000 + windupMs + ((Math.max(0, dash) * T) / dashSpeed) * 1000;
  return t <= ms;
}

export interface CalmProblem {
  kind: string;
  /** Where the foe (or icicle) is placed. */
  tx: number;
  ty: number;
  /** The spot it threatens: "start 16,7" or "checkpoint 57,29". */
  at: string;
  why: string;
}

/** Nothing solid in the straight line of tiles from (x0, y0) to (x1, y1) (both ends excluded). */
function lineClear(solidAt: (tx: number, ty: number) => boolean, x0: number, y0: number, x1: number, y1: number): boolean {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < n; i++) {
    const tx = Math.round(x0 + ((x1 - x0) * i) / n);
    const ty = Math.round(y0 + ((y1 - y0) * i) / n);
    if (solidAt(tx, ty)) return false;
  }
  return true;
}

/**
 * Every harmful foe or icicle that can hurt an idle Arni within `CALM_MS` of his arriving at the start or at a
 * checkpoint. Empty = a respawn is calm.
 */
export function calmSpotProblems(level: Level, ms: number = CALM_MS, waterRows: readonly number[] = []): CalmProblem[] {
  const out: CalmProblem[] = [];
  const tileAt = (tx: number, ty: number) => level.tiles[ty]?.[tx];
  const solidAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].solid;
  };
  const standableAt = (tx: number, ty: number): boolean => {
    const t = tileAt(tx, ty);
    return t !== null && t !== undefined && TILE_PROPS[t].standable;
  };
  /** The row a thing dropped into (tx, ty) comes to rest on, or -1 (lost down a pit, or in a wall). */
  const landing = (tx: number, ty: number): number => {
    for (let y = ty; y < level.height; y++) {
      if (solidAt(tx, y)) return -1;
      if (standableAt(tx, y + 1)) return y;
    }
    return -1;
  };
  /** Can a walker on the floor of row `ty` step from column `tx` to the next one (a floor, and no wall in the way)? */
  const floorTo = (tx: number, ty: number): boolean => standableAt(tx, ty + 1) && !solidAt(tx, ty);
  /**
   * The fewest tiles a walker starting on row `ty`, column `tx` must walk to stand at (gx, gy), within `budget`
   * (Infinity if it can't). A ledge-blind walker also steps off edges and walks on from where it lands.
   */
  const walkCost = (tx: number, ty: number, gx: number, gy: number, blind: boolean, budget: number): number => {
    const best: Record<string, number> = {};
    const queue: { tx: number; ty: number; cost: number }[] = [{ tx, ty, cost: 0 }];
    best[`${tx}:${ty}`] = 0;
    let found = Infinity;
    while (queue.length > 0) {
      queue.sort((a, b) => b.cost - a.cost);
      const at = queue.pop() as { tx: number; ty: number; cost: number };
      if (at.cost > best[`${at.tx}:${at.ty}`]) continue;
      if (at.ty === gy && at.tx === gx) {
        found = at.cost;
        break;
      }
      for (const dir of [-1, 1]) {
        const nx = at.tx + dir;
        const cost = at.cost + 1;
        if (cost > budget || solidAt(nx, at.ty)) continue;
        let ny = at.ty;
        if (!standableAt(nx, at.ty + 1)) {
          if (!blind) continue;
          ny = landing(nx, at.ty);
          if (ny < 0) continue;
        }
        const key = `${nx}:${ny}`;
        if (best[key] === undefined || cost < best[key]) {
          best[key] = cost;
          queue.push({ tx: nx, ty: ny, cost });
        }
      }
    }
    return found;
  };

  const spots = [
    { tx: level.playerStart.tx, ty: level.playerStart.ty, name: "start" },
    ...level.spawns.filter((s) => s.kind === "checkpoint").map((s) => ({ tx: s.tx, ty: s.ty, name: "checkpoint" })),
  ];
  for (const sp of spots) {
    const at = `${sp.name} ${sp.tx},${sp.ty}`;
    const sr = landing(sp.tx, sp.ty);
    for (const f of level.spawns) {
      const flag = (why: string) => out.push({ kind: f.kind, tx: f.tx, ty: f.ty, at, why });
      if (f.kind === "icicle") {
        if (sr >= f.ty && sr - f.ty <= ICICLE.rangeTiles && f.tx === sp.tx) {
          let clear = true;
          for (let y = f.ty + 1; y <= sr; y++) if (solidAt(f.tx, y)) clear = false;
          if (clear) flag("an icicle hangs over the spot and falls when Arni lands under it");
        }
        continue;
      }
      if (HARMFUL.indexOf(f.kind) < 0) continue;
      const dx = Math.abs(f.tx - sp.tx);
      if (dx <= NEAR_SPAWN_TILES && Math.abs(f.ty - sp.ty) <= NEAR_SPAWN_TILES) {
        flag(`placed within ${NEAR_SPAWN_TILES} tiles of the spot`);
        continue;
      }
      const fr = f.kind === "crownie" || f.kind === "bananacopter" || f.kind === "balloonBunch" || f.kind === "peelShark" ? f.ty : landing(f.tx, f.ty);
      if (fr < 0 || sr < 0) continue;
      const dr = Math.abs(sr - fr);
      const sameFloorRun = (): boolean => {
        if (fr !== sr) return false;
        for (let tx = Math.min(f.tx, sp.tx); tx <= Math.max(f.tx, sp.tx); tx++) if (!floorTo(tx, sr)) return false;
        return true;
      };
      switch (f.kind) {
        case "bunchling":
        case "kid":
        case "bruiser":
        case "mush":
        case "frostling":
        case "puffnana": {
          const onIce = f.kind === "frostling" && tileAt(f.tx, fr + 1) === "ice";
          const reach = onIce ? slideTiles(ms) + CONTACT_TILES : walkTiles(WALK_SPEED[f.kind] as number, ms);
          const cost = walkCost(f.tx, fr, sp.tx, sr, f.kind === "bunchling", Math.floor(reach) + WALKER_WANDER_TILES);
          if (cost - WALKER_WANDER_TILES <= reach) flag(`walks ${cost} tiles to the spot, ${WALKER_WANDER_TILES} less if it has wandered (reaches ${reach.toFixed(1)} in ${ms} ms)`);
          break;
        }
        case "peelback": {
          const A = AI.peelback;
          if (sameFloorRun() && chargerReaches(Math.max(0, dx - WANDER_TILES), ms, A.sightTiles, A.patrolSpeed, A.windupMs, A.chargeSpeed)) flag("charges along a clear floor");
          break;
        }
        case "billyRam": {
          const A = AI.billyRam;
          if (sameFloorRun() && chargerReaches(Math.max(0, dx - WANDER_TILES), ms, A.sightTiles, A.walkSpeed, A.pawMs, A.chargeSpeed)) flag("charges along a clear floor");
          break;
        }
        case "spotter":
        case "snowpeel": {
          const A = f.kind === "snowpeel" ? AI.snowpeel : AI.spotter;
          if (dx > A.wakeTiles || dr > A.wakeDyTiles) break;
          const x0 = (f.tx + 0.5) * T;
          const y0 = (fr + 1) * T - 46;
          const flight = PEEL_FLIGHT_MS / 1000;
          /** Does the lob to (tx, row)'s floor clear every solid tile on its parabola (Enemies.ts: lobVelocity)? It dies in a solid tile after its first 120 ms. */
          const arcClear = (tx: number, row: number): boolean => {
            const dxPx = (tx - f.tx) * T;
            const dyPx = (row + 1) * T - 30 - y0;
            const vy = (dyPx - 0.5 * PEEL_GRAVITY * flight * flight) / flight;
            for (let i = 1; i <= 24; i++) {
              const t = 0.12 + ((flight - 0.12) * i) / 24;
              const x = x0 + (dxPx * t) / flight;
              const y = y0 + vy * t + 0.5 * PEEL_GRAVITY * t * t;
              if (solidAt(Math.floor(x / T), Math.floor(y / T))) return false;
            }
            return true;
          };
          if (f.kind === "spotter") {
            if (arcClear(sp.tx, sr) && A.firstThrowMs + PEEL_FLIGHT_MS <= ms) flag(`wakes within ${A.wakeTiles} x ${A.wakeDyTiles} tiles and lobs at the spot`);
            break;
          }
          // A snowball is thrown to land short of Arni (snowball.ts snowballLandingDx: 224 px short, or half the gap),
          // then rolls on toward him, over ledges too, at up to 240 px/s.
          const gapPx = Math.abs(sp.tx - f.tx) * T;
          const landPx = Math.max(gapPx - SNOWBALL.landShortPx, gapPx / 2);
          const lx = f.tx + Math.sign(sp.tx - f.tx) * Math.round(landPx / T);
          const lr = landing(lx, fr - 1);
          if (lr < 0 || !arcClear(lx, lr)) break;
          const rollTiles = walkCost(lx, lr, sp.tx, sr, true, 6);
          if (rollTiles === Infinity) break;
          // from rest: accelerates (rollAccel) to rollSpeed, then rolls steady
          const accelMs = (SNOWBALL.rollSpeed / SNOWBALL.rollAccel) * 1000;
          const accelPx = (SNOWBALL.rollSpeed * SNOWBALL.rollSpeed) / (2 * SNOWBALL.rollAccel);
          const rollPx = Math.max(0, rollTiles * T - T * CONTACT_TILES);
          const rollMs = rollPx <= accelPx ? Math.sqrt((2 * rollPx) / SNOWBALL.rollAccel) * 1000 : accelMs + ((rollPx - accelPx) / SNOWBALL.rollSpeed) * 1000;
          if (A.firstThrowMs + PEEL_FLIGHT_MS + rollMs <= ms) flag(`its snowball lands short and rolls ${rollTiles} tiles to the spot`);
          break;
        }
        case "crownie": {
          const A = AI.crownie;
          // It flies a leg of about two tiles either side of where it was placed; judge the line from each tile it can reach along its row.
          let sees = false;
          for (const dir of [-1, 1]) {
            for (let step = 0; step <= CROWNIE_LEG_TILES; step++) {
              const px = f.tx + dir * step;
              if (solidAt(px, f.ty)) break;
              if (Math.abs(px - sp.tx) > A.sightTiles || dr > A.sightDyTiles) continue;
              if (lineClear(solidAt, px, f.ty, sp.tx, sp.ty)) sees = true;
            }
          }
          if (sees) flag("shoots along a clear line");
          break;
        }
        case "peelShark": {
          // Swims only in water: both it and the spot must be under the same surface (any tide). Within its 7 x 3 sight it winds up
          // (0.45 s) and lunges 4.6 tiles in 0.7 s, rests 1 s and lunges again: two lunges reach about 8 tiles before CALM_MS.
          const A = AI.peelShark;
          const wet = waterRows.some((surface) => f.ty >= surface && sr >= surface);
          if (!wet || dr > A.sightDyTiles) break;
          // It swims its whole row of open water, wall to wall: judge it from the nearest cell of that run.
          let lo = f.tx;
          let hi = f.tx;
          while (!solidAt(lo - 1, f.ty) && lo > 0) lo--;
          while (!solidAt(hi + 1, f.ty) && hi < level.width - 1) hi++;
          const near = sp.tx < lo ? lo : sp.tx > hi ? hi : sp.tx;
          if (Math.abs(near - sp.tx) > A.sightTiles + 1) break;
          if (lineClear(solidAt, near, f.ty, sp.tx, sp.ty)) flag("a Peel Shark in the same water lunges at the spot");
          break;
        }
        case "bananacopter": {
          if (dx <= AI.bananacopter.rangeTiles + 1 && dr <= 1) flag("its patrol passes over the spot");
          break;
        }
        default:
          break;
      }
    }
  }
  return out;
}
