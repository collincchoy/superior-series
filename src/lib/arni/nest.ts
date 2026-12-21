/**
 * The nest in the World Hub (Arni 2, preview only). Each accolade earned in a
 * level (accolades.ts: goal, clutch, enemies) is an egg that comes home here
 * and waits; hatching one draws its baby: a common for goal and clutch, the level's
 * pinned rare for enemies (pinned.ts drawEggBaby). All of it is worked out from the v2 save:
 * `levels[id].trophies` says which accolades were earned, and `hatched` says
 * which of those eggs have hatched, and into whom. (Picking up a level's eggs
 * only counts toward its clutch accolade.)
 * Design: docs/arni-babies.md, "The hatch moment" and "Babies in the hub".
 */
import { ACCOLADES, accoladeKey, accoladesEarned, awardsEggs, parseAccoladeKey, type Accolade } from "./accolades.js";
import { AREA_EGG_COUNT, babiesIn, babyById, type Baby, type BabyArea, type BabySpecies, type Rarity } from "./babies.js";
import { WORLD_AREA, drawEggBaby } from "./pinned.js";
import { LEVEL_IDS, levelById } from "./level/levels/index.js";
import { rekeyOldHatches, type SaveData } from "./save.js";

/** Which area's babies each world's eggs hold. */
export { WORLD_AREA };

/** An egg's save key: "w1-2#goal" (level id, then the accolade it was earned for). */
export function eggKey(levelId: string, accolade: Accolade): string {
  return accoladeKey(levelId, accolade);
}

/** Which area's babies this level's eggs hold, or null for an unknown level. */
export function areaOfLevel(levelId: string): BabyArea | null {
  const def = levelById(levelId);
  return (def && WORLD_AREA[def.world]) || null;
}

export function areaForLevel(levelId: string): BabyArea {
  const area = areaOfLevel(levelId);
  if (!area) throw new Error(`No baby area for level ${levelId}`);
  return area;
}

/** Every accolade egg earned, hatched or not, in play order (each level's goal, clutch, enemies). */
export function earnedEggs(s: SaveData): string[] {
  const out: string[] = [];
  for (const id of LEVEL_IDS) {
    const rec = s.levels[id];
    if (!rec || !awardsEggs(id)) continue;
    const earned = accoladesEarned(rec.trophies);
    for (const a of ACCOLADES) if (earned.indexOf(a) >= 0) out.push(eggKey(id, a));
  }
  return out;
}

/** Earned eggs not hatched yet, in play order. */
export function waitingEggs(s: SaveData): string[] {
  const hatched = rekeyOldHatches(s.hatched, s.levels);
  return earnedEggs(s).filter((key) => !hatched[key]);
}

export interface Hatch {
  save: SaveData;
  baby: Baby;
  eggKey: string;
}

/**
 * Hatch the first waiting egg that can hatch. `rand` is 0..1 (Math.random in
 * the game). An egg whose area has no babies left (more eggs than babies,
 * which today's levels never have) is skipped, so it can't block the rest.
 * Null when nothing can hatch.
 */
export function hatchNext(s: SaveData, rand: number): Hatch | null {
  for (const key of waitingEggs(s)) {
    const out = hatchEgg(s, key, rand);
    if (out) return out;
  }
  return null;
}

/**
 * Hatch one named egg (the end screen hatches the accolades just earned, not
 * whatever waits first). Null if it isn't earned, has hatched already, or its
 * area has no baby left.
 */
export function hatchEgg(s: SaveData, key: string, rand: number): Hatch | null {
  if (waitingEggs(s).indexOf(key) < 0) return null;
  // Old index keys not yet re-keyed (a save built in memory) take over their level's accolades first.
  const hatched = rekeyOldHatches(s.hatched, s.levels);
  const parsed = parseAccoladeKey(key);
  const hatchedIds = Object.keys(hatched).map((k) => hatched[k]);
  const baby = parsed && drawEggBaby(parsed.levelId, parsed.accolade, hatchedIds, rand);
  return baby ? { save: { ...s, hatched: { ...hatched, [key]: baby.id } }, baby, eggKey: key } : null;
}

/** "Raptors 7/15". */
export function areaProgress(s: SaveData, area: BabyArea): { hatched: number; total: number } {
  const ids = babiesIn(area).map((b) => b.id);
  const hatched = Object.keys(s.hatched).filter((k) => ids.indexOf(s.hatched[k]) >= 0).length;
  return { hatched, total: AREA_EGG_COUNT[area] };
}

export const SPECIES_PLURAL: Record<BabySpecies, string> = {
  friend: "Special Edition",
  raptor: "Raptors",
  bolt: "Bolt-babies",
  woolly: "Woollies",
  plesio: "Plesiosaurs",
  ptero: "Pterodactyls",
  goat: "Goat kids",
  parasaur: "Parasaurs",
  golden: "Plush T. rexes",
};

/** A set's count for the name card and the Buddy Book: "Raptors 7/15". */
export function setCounter(species: BabySpecies, hatched: number, total: number): string {
  return `${SPECIES_PLURAL[species]} ${hatched}/${total}`;
}

/**
 * A big backlog (e.g. moving in with 30 eggs): after 3 hatches in one visit,
 * offer to pop the rest quickly. Hatches skipped with a tap count too: a
 * player tapping through is already asking to go faster.
 */
export function offerHatchAll(hatchedThisVisit: number, waiting: number): boolean {
  return hatchedThisVisit >= 3 && waiting > 0;
}

/** When each beat of the hatch happens, in ms from the start (as in the Baby Lab). */
export interface HatchTimeline {
  wobbleMs: readonly [number, number];
  /** The shell glints into its rare or super look; null for commons. */
  tellMs: number | null;
  crackMs: readonly [number, number];
  popMs: number;
  /** Fanfare and the name card. */
  cardMs: number;
  chirpMs: number;
}

export function hatchTimeline(rarity: Rarity): HatchTimeline {
  const special = rarity !== "common";
  const t = special ? 2200 : 1700;
  return {
    wobbleMs: [0, 900],
    tellMs: special ? 1500 : null,
    crackMs: [t, t + 700],
    popMs: t + 1450,
    cardMs: t + 1900,
    chirpMs: t + 2400 + (special ? 300 : 0),
  };
}

/** Hatched babies, oldest first. */
export function hatchedBabies(s: SaveData): Baby[] {
  const out: Baby[] = [];
  for (const k of Object.keys(s.hatched)) {
    const b = babyById(s.hatched[k]);
    if (b) out.push(b);
  }
  return out;
}

/**
 * Who plays around the nest: at most `max` (old iPads), the newest half
 * first, then a random pick of everyone else.
 */
export function nestCrowd(s: SaveData, max: number, rand: () => number): Baby[] {
  // Newest first; the buddy follows Arni instead of playing here.
  const all = hatchedBabies(s)
    .reverse()
    .filter((b) => b.id !== s.buddy);
  if (all.length <= max) return all;
  const newest = Math.ceil(max / 2);
  const out = all.slice(0, newest);
  const rest = all.slice(newest);
  while (out.length < max && rest.length) out.push(rest.splice(Math.floor(rand() * rest.length), 1)[0]);
  return out;
}
