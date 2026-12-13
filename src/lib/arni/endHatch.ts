/**
 * The end screen's trophies (Arni 2 preview, Milestone 5.5). Each earned
 * accolade whose egg hasn't hatched shows an egg the player taps to hatch
 * (Enter hatches the first one); hatched ones show their baby; missing ones
 * are greyed out with a hint. Pure: the victory scene and the hatch scene only draw it.
 * Design: docs/arni-2-plan.md, "Hatching: tap the trophy, on the end screen".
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
  hint?: string;
  /** This very run got it (the goal always; all eggs; every baddie). */
  thisRun: boolean;
}

/** How a slot's medal looks: `lit` (gold ring, full colour) when this run got it; `check` when it's ever been earned. */
export function medalLook(slot: EndSlot): { lit: boolean; check: boolean } {
  return { lit: slot.thisRun, check: slot.state !== "missing" };
}

/** Whether this run got an accolade. */
function gotThisRun(accolade: Accolade, run: RunTally): boolean {
  if (accolade === "clutch") return run.eggsTotal > 0 && run.eggs >= run.eggsTotal;
  if (accolade === "enemies") return run.foesLeft === 0;
  return true;
}

/** The note under a trophy on the end screen: only an egg still to hatch gets one (no baby names or hints, to keep the card calm). */
export function slotNote(slot: EndSlot): string | undefined {
  return slot.state === "egg" ? "Tap to hatch!" : undefined;
}

/** The egg Enter or Space hatches: the first still waiting. None once all have hatched (the keys go to the main button). */
export function nextEgg(slots: readonly EndSlot[]): EndSlot | undefined {
  return slots.find((s) => s.state === "egg");
}

/** The 3 slots for a level, from the save as it stands now. Any unhatched egg can hatch here, a new one or one left waiting at the nest. */
export function endSlots(save: SaveData, levelId: string, run: RunTally): EndSlot[] {
  const rec = save.levels[levelId];
  const earned = rec ? accoladesEarned(rec.trophies) : [];
  return ACCOLADES.map((accolade) => {
    const key = accoladeKey(levelId, accolade);
    const thisRun = gotThisRun(accolade, run);
    if (earned.indexOf(accolade) < 0) return { accolade, key, state: "missing", hint: slotHint(accolade, run), thisRun };
    const baby = save.hatched[key] ? babyById(save.hatched[key]) : undefined;
    if (baby) return { accolade, key, state: "baby", baby, thisRun };
    return { accolade, key, state: "egg", thisRun };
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
