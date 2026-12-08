/**
 * The "Rex escaped!" intro: a few title cards, tap to go on. It plays once,
 * when Arni moves into Nest Valley (docs/arni-2-plan.md, "Story").
 * Each card is a short line of big text over a few existing sprites.
 */
import type { AssetKey } from "./assets.js";
import { BABY_LOAD_SIZE } from "./babyAssets.js";

export interface CardProp {
  key: AssetKey;
  /** Position in the 1280×720 view. */
  x: number;
  y: number;
  scale: number;
  flipX?: boolean;
  /** Bob up and down (a sneaky or happy bounce). */
  bob?: boolean;
}

export interface IntroCard {
  title: string;
  text: string;
  /** Background tint for the card. */
  sky: number;
  props: readonly CardProp[];
  /** Baby silhouettes tumbling across the card (the eggs scattering). */
  silhouettes?: readonly { species: SilhouetteSpecies; x: number; y: number; scale: number; angle: number }[];
  /** A "?" silhouette: the egg that isn't a dino. */
  mystery?: { x: number; y: number };
  /** Egg slots that light up one at a time, with their labels. */
  slots?: readonly string[];
}

export type SilhouetteSpecies = "raptor" | "bolt" | "woolly" | "plesio" | "ptero";
/** The eggs that tumbled out of Rex's sack, in the order they appear. */
export const SCATTER_SPECIES: readonly SilhouetteSpecies[] = ["raptor", "bolt", "woolly", "plesio", "ptero"];
/** The three accolades of every level, as the card names them. */
export const SLOT_LABELS: readonly string[] = ["Reach the gate", "Find the clutch", "Beat every banana"];

const ESCAPED: IntroCard = {
  title: "Rex escaped!",
  text: "After the throne fight, Rex ran out the back of his banana factory…",
  sky: 0x3a2f66,
  props: [
    { key: "rex", x: 860, y: 520, scale: 1.2, flipX: true, bob: true },
    { key: "arni-idle", x: 330, y: 520, scale: 1.4 },
  ],
};

const STOLE: IntroCard = {
  title: "…with the whole clutch!",
  text: "He snuck into Nest Valley and grabbed every egg in the nest.",
  sky: 0x1b1433,
  props: [
    { key: "rex", x: 760, y: 520, scale: 1.1, flipX: true },
    { key: "egg", x: 650, y: 330, scale: 1.4, bob: true },
    { key: "egg", x: 760, y: 300, scale: 1.4, bob: true },
    { key: "egg", x: 870, y: 330, scale: 1.4, bob: true },
  ],
};

const SCATTER: IntroCard = {
  title: "Eggs everywhere!",
  text: "…and they're not all dinos!",
  sky: 0x2a6f8f,
  props: [
        { key: "egg", x: 300, y: 520, scale: 1.2, bob: true },
    { key: "egg", x: 980, y: 510, scale: 1.2, bob: true },
  ],
  silhouettes: SCATTER_SPECIES.map((species, i) => ({ species, x: 170 + i * 200, y: 360 + (i % 2) * 70, scale: 0.8, angle: (i - 2) * 9 })),
  mystery: { x: 1170, y: 440 },
};

const BRING_HOME: IntroCard = {
  title: "Bring them home!",
  text: "reach the gate · find the clutch · beat every banana",
  sky: 0x5ec8ff,
  props: [{ key: "arni-idle", x: 200, y: 540, scale: 1.4, bob: true }],
  slots: SLOT_LABELS,
};

/** The story cards for moving in. The nest keeper takes over from here (tour.ts). */
export function introCards(): IntroCard[] {
  return [ESCAPED, STOLE, SCATTER, BRING_HOME];
}

/**
 * The silhouettes card 3 scatters. A world's art only loads its own species,
 * but the intro shows all five, so the loader adds them (a key already loaded is skipped).
 */
export function scatterAssetList(): { key: string; file: string; width: number; height: number }[] {
  return SCATTER_SPECIES.map((sp) => ({ key: `silhouette-${sp}`, file: `babies/silhouette-${sp}.svg`, width: BABY_LOAD_SIZE, height: BABY_LOAD_SIZE }));
}
