/**
 * The group hatch (Arni 2 preview): on the way out of the end card, every egg
 * of the level still waiting hatches in one quick scene, then the new babies
 * stand side by side for a buddy choice. (Eggs used to wait for a tap on their
 * trophy, or a walk to the nest, and players never saw them.) Pure: only
 * HatchPartyScene draws it.
 */
import type { Baby, Rarity } from "./babies.js";
import { claimFirstBuddy, compareToBuddy, perkLadder, perkSummary, perkTier } from "./buddy.js";
import type { EndSlot } from "./endHatch.js";
import { hatchEgg } from "./nest.js";
import type { SaveData } from "./save.js";

/** The save keys of the eggs still to hatch on the end card, in order. */
export function eggsToHatch(slots: readonly EndSlot[]): string[] {
  return slots.filter((s) => s.state === "egg").map((s) => s.key);
}

/** Hatch these eggs, one after another, into one save. One that can't hatch is passed over. No buddy is picked: that's the player's choice. */
export function hatchGroup(save: SaveData, keys: readonly string[], rand: () => number): { save: SaveData; babies: Baby[] } {
  let s = save;
  const babies: Baby[] = [];
  for (const key of keys) {
    const out = hatchEgg(s, key, rand());
    if (!out) continue;
    s = out.save;
    babies.push(out.baby);
  }
  return { save: s, babies };
}

export interface PartyEgg {
  /** Its shell glints into its rare or super look; null for commons. */
  glintMs: number | null;
  crackMs: number;
  popMs: number;
}

const FIRST_MS = 450;
const CRACK_TO_POP_MS = 300;
const NEXT_MS = 350;
const GLINT_MS = 750;
const CARDS_MS = 650;

/** When each beat happens, in ms from the start: they wobble together, then pop one by one, a rare one taking its time. */
export function partyTimeline(rarities: readonly Rarity[]): { eggs: PartyEgg[]; cardsMs: number } {
  let t = FIRST_MS;
  let lastPop = 0;
  const eggs = rarities.map((r): PartyEgg => {
    const glintMs = r === "common" ? null : t;
    const crackMs = glintMs === null ? t : t + GLINT_MS;
    const popMs = crackMs + CRACK_TO_POP_MS;
    lastPop = popMs;
    t = popMs + NEXT_MS;
    return { glintMs, crackMs, popMs };
  });
  return { eggs, cardsMs: lastPop + CARDS_MS };
}

export function partyTitle(n: number): string {
  return n === 1 ? "A new baby!" : `${n} new babies!`;
}

/** What it does as a buddy, short enough for a card. */
export function cardAbility(b: Baby): string {
  return perkSummary(b.species);
}

/** How strong this baby's power is ("5 tiles"), so a rare one reads better than a common of its kind. Empty for a power that is the same at every rarity (Rocco's has no ladder). */
export function cardStrength(b: Baby): string {
  const ladder = perkLadder(b.species);
  if (ladder.every((r) => r.text === ladder[0].text)) return "";
  const rung = ladder.filter((r) => r.tier === perkTier(b.rarity))[0];
  return rung ? rung.text : "";
}

/** The gold line on a card: it has your buddy's power, only better. */
export function cardNote(b: Baby, buddy: Baby | null): string | null {
  const note = compareToBuddy(b, buddy);
  return buddy && note && cardStrength(b) && note.startsWith("Stronger") ? `Stronger than ${buddy.name}!` : null;
}

/** Leaving without choosing: the buddy stays, or with none yet the first new baby comes along. */
export function leaveParty(s: SaveData, babies: readonly Baby[]): SaveData {
  return babies.length ? claimFirstBuddy(s, babies[0].id) : s;
}
