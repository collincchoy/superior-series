/**
 * The nest keeper (Arni 2 preview, Milestone 5.5): a friendly grown-up dino in
 * an apron who minds the nest in the World Hub. Talking to her does what the
 * nest always did (hatch waiting eggs), and with nothing to hatch she explains
 * buddies and the Buddy Book (`buddyGuide`). She leads the first-visit
 * walkthrough (tour.ts) with one-line bubbles.
 *
 * Her art is preview-only and loads from this module's list, never from the
 * live ASSETS manifest. Goat mode leaves her as she is (she is not in
 * GOAT_SKINS, so `goatified` returns her own key).
 */
import { currentBuddy, perkAbility, perkIcon, perkSummary, speciesPerkName } from "./buddy.js";
import { SPECIES_PLURAL } from "./nest.js";
import { AREA_SPECIES, BABY_AREAS, type Baby, type BabyArea, type BabySpecies } from "./babies.js";
import { BOOK_TITLE } from "./bookLayout.js";
import type { PerkIconKey } from "./perkArt.js";
import { eggsRescued, type SaveData } from "./save.js";
import type { TourStep } from "./tour.js";

/** Her name, in one place: the walkthrough's bubbles and the hub use it. */
export const NEST_KEEPER_NAME = "Nana Tess";

export const NEST_KEEPER_ART = {
  idle: "keeper-idle",
  talk: "keeper-talk",
} as const;

export type NestKeeperArtKey = (typeof NEST_KEEPER_ART)[keyof typeof NEST_KEEPER_ART];

export interface NestKeeperAsset {
  key: NestKeeperArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Both poses share one canvas (feet on the bottom edge, facing right). */
export const NEST_KEEPER_SIZE = { width: 128, height: 160 } as const;

export function nestKeeperAssetList(): NestKeeperAsset[] {
  const a = (key: NestKeeperArtKey): NestKeeperAsset => ({ key, file: `keeper/${key.slice("keeper-".length)}.svg`, ...NEST_KEEPER_SIZE });
  return [a(NEST_KEEPER_ART.idle), a(NEST_KEEPER_ART.talk)];
}

const eggs = (n: number): string => (n === 1 ? "1 egg" : `${n} eggs`);

/** The walkthrough's bubble at each step; `left` is the eggs still waiting to hatch. */
export function tourLine(step: TourStep, left: number): string {
  switch (step) {
    case "nest":
      return "You brought eggs home! Let's hatch one.";
    case "more":
      return `You've got ${left === 1 ? "1 more egg" : `${left} more eggs`}!`;
    case "door":
      return "3 eggs to earn in every level! Check the trophies behind each door. Try the World 1 door!";
  }
}

/** Her hello outside the walkthrough. */
export function keeperGreeting(waiting: number, hasBabies: boolean): string {
  if (waiting > 0) return `${eggs(waiting)} to hatch! Come on over.`;
  if (hasBabies) return `The babies are doing great. Take a look at the ${BOOK_TITLE}!`;
  return "Bring me eggs from the worlds and I'll help them hatch!";
}

/** After the first baby is made the buddy: what its power is. */
export function buddyStepLine(b: Baby): string {
  return `${b.name} ${perkAbility(b)}. Every kind of baby has its own power, and rarer babies do it better.`;
}

/** Where she stands, given the nest's centre and ground line: a little way to its right. */
export function keeperSpot(nest: { x: number; y: number }): { x: number; y: number } {
  return { x: nest.x + 200, y: nest.y };
}

/** Whether she is in the talking pose: during the walkthrough's nest steps, and when Arni walks up to her. */
export function keeperTalks(step: TourStep | null, arniNear: boolean): boolean {
  return arniNear || step === "nest" || step === "more";
}

/** Her own chat bubble over her head: only outside the walkthrough, whose pinned line does all the talking. */
export function keeperBubbleShows(step: TourStep | null, arniNear: boolean): boolean {
  return arniNear && step === null;
}

// ── Talking to her: the buddy guide ─────────────────────────────────

/** What WHIP does by the nest or by her: eggs first; the nest opens the book; she always talks. */
export type KeeperAction = "hatch" | "book" | "talk";

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const touches = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const midX = (b: Box): number => (b.left + b.right) / 2;

/** Which spot Arni is at: the nest or Nana Tess. Standing over both, the one nearer his middle wins (so walking up to her talks to her). */
export function nearestZone(arni: Box, nest: Box, keeper: Box | null): "nest" | "keeper" | null {
  const n = touches(arni, nest);
  const k = !!keeper && touches(arni, keeper);
  if (n && k && keeper) return Math.abs(midX(arni) - midX(keeper)) < Math.abs(midX(arni) - midX(nest)) ? "keeper" : "nest";
  return n ? "nest" : k ? "keeper" : null;
}

export function keeperAction(at: { atNest: boolean; atKeeper: boolean; waiting: number; hasBabies: boolean }): KeeperAction | null {
  if (!at.atNest && !at.atKeeper) return null;
  if (at.waiting > 0) return "hatch";
  if (at.atNest && at.hasBabies) return "book";
  return "talk";
}

export interface GuideSpecies {
  species: Exclude<BabySpecies, "golden">;
  /** "Raptors"; "???" until its world's door has opened. */
  label: string;
  /** The perk icon (perkArt.ts), or null while it is a secret. */
  icon: PerkIconKey | null;
  perk: string;
  summary: string;
  /** Its world is open, so the power isn't a secret any more. */
  known: boolean;
}

export interface GuidePage {
  kind: "intro" | "species" | "rarity" | "eggs" | "book";
  title: string;
  text: string;
  /** The "species" page's list, in world order. */
  species?: GuideSpecies[];
}

/**
 * Nana Tess's talk about buddies, a page at a time. `open`: the areas whose world door has opened.
 * Before the first egg it's just what buddies are and how to earn one; the rest waits until there's a baby to use it on.
 */
export function buddyGuide(s: SaveData, open: readonly BabyArea[]): GuidePage[] {
  const buddy = currentBuddy(s);
  // One entry per kind (Starry Encore's babies are pterodactyls too): known once any of its worlds is open.
  const kinds: (typeof AREA_SPECIES)[BabyArea][] = [];
  for (const area of BABY_AREAS) if (kinds.indexOf(AREA_SPECIES[area]) < 0) kinds.push(AREA_SPECIES[area]);
  const species = kinds.map((sp): GuideSpecies => {
    const known = BABY_AREAS.some((area) => AREA_SPECIES[area] === sp && open.indexOf(area) >= 0);
    return { species: sp, label: known ? SPECIES_PLURAL[sp] : "???", icon: known ? perkIcon(sp) : null, perk: known ? speciesPerkName(sp) : "A secret!", summary: known ? perkSummary(sp) : "Open its world to find out.", known };
  });
  const pages: GuidePage[] = [
    {
      kind: "intro",
      title: "Your buddy",
      text: "Every egg you rescue hatches into a baby dino. Pick one to be your buddy and it follows you into every level to help.",
    },
    {
      kind: "species",
      title: "Every kind, its own power",
      text: "Each kind of baby has its own power. The babies from each world share it.",
      species,
    },
    {
      kind: "rarity",
      title: "Rarer babies do it better",
      text: "Common babies are plain, Rare babies have a green frame, and Super-rare babies shine gold. The rarer the baby, the stronger its power!",
    },
    {
      kind: "eggs",
      title: "3 eggs in every level",
      text: "Earn an egg for each trophy: reach the goal, find all 3 eggs in one run, and beat every baddie. Check the trophies behind each door!",
    },
    {
      kind: "book",
      title: `The ${BOOK_TITLE}`,
      text: `Use the nest to open the ${BOOK_TITLE}. Tap a baby to see its power, then Make buddy.${buddy ? ` Right now ${buddy.name} is your buddy.` : ""}`,
    },
  ];
  return eggsRescued(s) > 0 ? pages : pages.filter((p) => p.kind === "intro" || p.kind === "eggs");
}
