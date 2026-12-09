/**
 * The nest keeper (Arni 2 preview, Milestone 5.5): a friendly grown-up dino in
 * an apron who minds the nest in the World Hub. Talking to her does what the
 * nest always did (hatch waiting eggs, pick a buddy, open the Nest Book), and
 * she leads the first-visit walkthrough (tour.ts) with one-line bubbles.
 *
 * Her art is preview-only and loads from this module's list, never from the
 * live ASSETS manifest. Goat mode leaves her as she is (she is not in
 * GOAT_SKINS, so `goatified` returns her own key).
 */
import { perkAbility } from "./buddy.js";
import type { Baby } from "./babies.js";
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
  if (hasBabies) return "The babies are doing great. Take a look at the Nest Book!";
  return "Bring me eggs from the worlds and I'll help them hatch!";
}

/** After the first baby is made the buddy: what its trick is. */
export function buddyStepLine(b: Baby): string {
  return `${b.name} ${perkAbility(b)}. Every kind of baby has its own trick, and rarer babies do it better.`;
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
