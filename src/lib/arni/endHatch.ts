/**
 * The end screen's trophies (Arni 2 preview, Milestone 5.5). A win turns each
 * accolade earned for the first time into an egg that hatches on the spot;
 * accolades earned before show their baby; missing ones are greyed out with a
 * hint. Pure: the victory scene and the hatch scene only draw it.
 * Design: docs/arni-2-plan.md, "Hatching: right away, on the end screen".
 */
import { ACCOLADES, accoladeKey, accoladesEarned, awardsEggs, type Accolade } from "./accolades.js";
import { babyById, type Baby } from "./babies.js";
import type { SaveData } from "./save.js";
import type { Trophies } from "./victory.js";

/** What a run did, for the hints. */
export interface RunTally {
  /** Level eggs found this run, and how many the level holds. */
  eggs: number;
  eggsTotal: number;
  /** Foes still standing at the end (0 when the enemies accolade was won). */
  foesLeft: number;
}

/**
 * The accolades this run earned for the first time, in order. `before` is the
 * level's best trophies before the win (none on a first win). A level that
 * awards no eggs (the Goat King's throne) has none.
 */
export function newAccolades(before: Trophies | undefined, after: Trophies, levelId?: string): Accolade[] {
  if (levelId !== undefined && !awardsEggs(levelId)) return [];
  const had = before ? accoladesEarned(before) : [];
  return accoladesEarned(after).filter((a) => had.indexOf(a) < 0);
}

/**
 * The eggs to hatch on the end screen: the newly earned accolades whose egg is
 * in the save and hasn't hatched (an old hatch re-keyed onto it counts as hatched).
 */
export function eggsToHatch(save: SaveData, levelId: string, newly: readonly Accolade[]): string[] {
  const rec = save.levels[levelId];
  if (!rec || !awardsEggs(levelId)) return [];
  const earned = accoladesEarned(rec.trophies);
  return ACCOLADES.filter((a) => newly.indexOf(a) >= 0 && earned.indexOf(a) >= 0)
    .map((a) => accoladeKey(levelId, a))
    .filter((key) => !save.hatched[key]);
}

/**
 * The line under a missing trophy on the end screen, when its caption (this
 * run's count, trophyRow.ts endCaption) doesn't already say it all: the eggs
 * trophy's one-run rule. None for the baddies; the goal is never missing on a win.
 */
export function slotHint(accolade: Accolade, run: RunTally): string | undefined {
  if (accolade === "clutch") return `Find all ${run.eggsTotal} in one run`;
  if (accolade === "goal") return "Finish the level";
  return undefined;
}

export interface EndSlot {
  accolade: Accolade;
  key: string;
  /** `baby`: hatched, shows its face. `egg`: earned, not hatched yet. `missing`: greyed out. */
  state: "baby" | "egg" | "missing";
  baby?: Baby;
  /** An egg that hatches on this screen (the others wait at the nest). */
  hatching: boolean;
  hint?: string;
}

/** The note under a trophy on the end screen: only an egg still to hatch gets one (no baby names or hints, to keep the card calm). */
export function slotNote(slot: EndSlot): string | undefined {
  return slot.state === "egg" ? "Buddy to hatch!" : undefined;
}

/** The 3 slots for a level, from the save as it stands now. `hatching` are the accolades being hatched on this screen. */
export function endSlots(save: SaveData, levelId: string, hatching: readonly Accolade[], run: RunTally): EndSlot[] {
  const rec = save.levels[levelId];
  const earned = rec ? accoladesEarned(rec.trophies) : [];
  return ACCOLADES.map((accolade) => {
    const key = accoladeKey(levelId, accolade);
    if (earned.indexOf(accolade) < 0) return { accolade, key, state: "missing", hatching: false, hint: slotHint(accolade, run) };
    const baby = save.hatched[key] ? babyById(save.hatched[key]) : undefined;
    if (baby) return { accolade, key, state: "baby", baby, hatching: false };
    return { accolade, key, state: "egg", hatching: hatching.indexOf(accolade) >= 0 };
  });
}

/**
 * The hatch scene's mode from its start data: the eggs to hatch on the end
 * screen, or null for the nest. Only an explicit non-empty list of egg keys
 * counts, so stale data (Phaser keeps a scene's old data when it is launched
 * again without any) can never leave the nest in end-screen mode.
 */
export function hatchQueue(data: unknown): string[] | null {
  const eggs = typeof data === "object" && data !== null ? (data as { eggs?: unknown }).eggs : undefined;
  if (!Array.isArray(eggs) || eggs.length === 0 || !eggs.every((k) => typeof k === "string")) return null;
  return eggs.slice() as string[];
}

export type HatchMode = { kind: "end"; eggs: string[] } | { kind: "tour"; step: "nest" | "more" } | { kind: "nest" };

/**
 * Which hatch the hatch scene runs, from its start data: the end screen's
 * queue (an explicit egg list), the nest keeper's guided hatch (tour.ts), or
 * the plain nest. Every launch passes explicit data, so a stale queue or tour
 * step from an earlier launch never comes back.
 */
export function hatchMode(data: unknown): HatchMode {
  const eggs = hatchQueue(data);
  if (eggs) return { kind: "end", eggs };
  const tour = typeof data === "object" && data !== null ? (data as { tour?: unknown }).tour : undefined;
  return tour === "nest" || tour === "more" ? { kind: "tour", step: tour } : { kind: "nest" };
}
