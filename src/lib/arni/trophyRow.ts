/**
 * A level's 3 trophies (Arni 2 preview): clear the level, find all its eggs in
 * one run, beat every baddie. Each earned trophy is an egg to hatch. The level
 * map, the end-of-level screen and the level start all show them the same
 * way: a round medal with one icon, bright with a check once earned, dim until
 * then (drawn by scenes/systems/TrophyMedal.ts). Pure: the scenes only draw it.
 */
import { ACCOLADES, accoladesEarned, awardsEggs, type Accolade } from "./accolades.js";
import { levelById, LEVELS, type WorldId } from "./level/levels/index.js";
import type { SaveData } from "./save.js";

/** The icon on each trophy's medal: the exit gate, an egg, a banana. */
export const TROPHY_ICON: Record<Accolade, string> = {
  goal: "exit-portal-frame",
  clutch: "egg",
  enemies: "banana-bunchling",
};

/** One short label per trophy, the same everywhere, in words players use (the code's "clutch" is "3/3 eggs"). */
export const TROPHY_LABEL: Record<Accolade, string> = {
  goal: "Clear",
  clutch: "3/3 eggs",
  enemies: "All baddies",
};

export interface Trophy {
  accolade: Accolade;
  earned: boolean;
}

/** A level's 3 trophies from the save, or null when it awards none (the Goat King's throne). */
export function levelTrophies(save: SaveData, levelId: string): Trophy[] | null {
  if (!levelById(levelId) || !awardsEggs(levelId)) return null;
  const rec = save.levels[levelId];
  const earned = rec ? accoladesEarned(rec.trophies) : [];
  return ACCOLADES.map((accolade) => ({ accolade, earned: earned.indexOf(accolade) >= 0 }));
}

/** A world's trophies earned and possible (3 per level; the Goat King's throne has none), for its hub door. */
export function worldTrophyCount(save: SaveData, world: WorldId): { earned: number; total: number } {
  let earned = 0;
  let total = 0;
  for (const l of LEVELS) {
    if (l.world !== world) continue;
    const row = levelTrophies(save, l.id);
    if (!row) continue;
    total += row.length;
    earned += row.filter((t) => t.earned).length;
  }
  return { earned, total };
}

/** The row shown as a level starts: its trophies, until it has all 3. */
export function startTrophies(save: SaveData, levelId: string): Trophy[] | null {
  const row = levelTrophies(save, levelId);
  return row && row.some((t) => !t.earned) ? row : null;
}

/** The level map's line for a beaten level ("Clear ✓ · 3/3 eggs ✗ · All baddies ✓"). Null until beaten. */
export function trophySummary(save: SaveData, levelId: string): string | null {
  const row = save.levels[levelId] ? levelTrophies(save, levelId) : null;
  return row ? row.map((t) => `${TROPHY_LABEL[t.accolade]} ${t.earned ? "✓" : "✗"}`).join(" · ") : null;
}

export interface RunCount {
  eggs: number;
  eggsTotal: number;
  foesLeft: number;
  foesTotal: number;
}

/**
 * The end screen's caption under a trophy, about this run: its name ("3/3
 * eggs") when this run got it, else how close this run came ("2/3 eggs",
 * "All baddies 12/17"), even if an earlier run earned it.
 */
export function endCaption(accolade: Accolade, run: RunCount, thisRun: boolean): string {
  if (thisRun) return TROPHY_LABEL[accolade];
  if (accolade === "clutch") return `${run.eggs}/${run.eggsTotal} eggs`;
  if (accolade === "enemies") return `${TROPHY_LABEL.enemies} ${run.foesTotal - run.foesLeft}/${run.foesTotal}`;
  return TROPHY_LABEL.goal;
}
