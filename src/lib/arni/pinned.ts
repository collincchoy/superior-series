/**
 * The hybrid draw (Arni 2, preview only; Milestone 5.5). Goal and clutch eggs
 * hatch a random common from their area; a level's enemies egg hatches the
 * rare or super-rare pinned to that level, so the hardest accolade has a
 * prize you can see coming. Design: docs/arni-2-plan.md, "Which baby: hybrid draw".
 */
import type { Accolade } from "./accolades.js";
import { babiesIn, babyById, type Baby, type BabyArea } from "./babies.js";
import { ENCORE_WORLD, KEEP_WORLD, levelById, type WorldId } from "./level/levels/index.js";

/** Which area's babies each world's eggs hold. */
export const WORLD_AREA: Record<WorldId, BabyArea> = { "1": "jungle", "2": "factory", "3": "peaks", "4": "lagoon", "5": "sky", [KEEP_WORLD]: "goat", [ENCORE_WORLD]: "gallery" };

/**
 * Each level's enemies baby: a world's levels 1-4 take its 4 rares in roster
 * order, and its boss level (5) takes the super-rare. The Goat Keep has 2 rares
 * and a super-rare for K1-K3 (the throne has no eggs). The Sky's four rares
 * pin to Cloud Steps to The Airship Chase, and its super-rare, Comet, to Sky Rex's airship.
 */
export const PINNED_RARE: Readonly<Record<string, string>> = {
  "w1-1": "ember", "w1-2": "glowbug", "w1-3": "rumba", "w1-4": "vinny", "w1-5": "prismo",
  "w2-1": "glitch", "w2-2": "jukebolt", "w2-3": "professor-cog", "w2-4": "shiny", "w2-5": "astro",
  "w3-1": "twinkle", "w3-2": "avalanche", "w3-3": "fuzzbert", "w3-4": "icebeard", "w3-5": "lumi",
  "w4-1": "patch", "w4-2": "glowfin", "w4-3": "coral", "w4-4": "tubular", "w4-5": "nessie",
  "w5-1": "captain-cumulus", "w5-2": "stormy", "w5-3": "dusky", "w5-4": "plume", "w5-5": "comet",
  "w3b-1": "bonk", "w3b-2": "squeaker", "w3b-3": "princess-bleatrice",
  "w4b-1": "impasto", "w4b-2": "starling",
};

/** The baby a level's enemies egg hatches, for the level list's silhouettes. */
export function pinnedBaby(levelId: string): Baby | undefined {
  return PINNED_RARE[levelId] ? babyById(PINNED_RARE[levelId]) : undefined;
}

function pick(pool: readonly Baby[], rand: number): Baby | undefined {
  if (!pool.length) return undefined;
  return pool[Math.floor(Math.min(Math.max(rand, 0), 0.999999) * pool.length)];
}

/**
 * Who hatches from a level's accolade egg. `hatched` is every baby id hatched
 * so far, `rand` is 0..1. Never a duplicate:
 * - enemies: the pinned baby, unless it's already hatched (an old random draw
 *   got there first) or the level pins none: then any unhatched baby of the area;
 * - goal / clutch: an unhatched common of the area, and once those run out
 *   (old hatches put commons in enemies slots) any unhatched baby.
 * Since every egg takes one baby and an area has exactly as many babies as
 * eggs, no egg is ever left without one. Undefined only when the area is complete.
 */
export function drawEggBaby(levelId: string, accolade: Accolade, hatched: readonly string[], rand: number): Baby | undefined {
  const def = levelById(levelId);
  const area = def && WORLD_AREA[def.world];
  if (!area) return undefined;
  const left = babiesIn(area).filter((b) => hatched.indexOf(b.id) < 0);
  if (accolade === "enemies") {
    const pinned = pinnedBaby(levelId);
    if (pinned && left.some((b) => b.id === pinned.id)) return pinned;
    return pick(left, rand);
  }
  const commons = left.filter((b) => b.rarity === "common");
  return pick(commons.length ? commons : left, rand);
}
