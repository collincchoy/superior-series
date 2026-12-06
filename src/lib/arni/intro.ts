/**
 * The "Rex escaped!" intro: a few title cards, tap to go on. It plays once,
 * when Arni moves into Nest Valley (docs/arni-2-plan.md, "Story").
 * Each card is a short line of big text over a few existing sprites.
 */
import type { AssetKey } from "./assets.js";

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
}

export const INTRO_CARDS: readonly IntroCard[] = [
  {
    title: "Rex escaped!",
    text: "After the throne fight, Rex ran out the back of his banana factory…",
    sky: 0x3a2f66,
    props: [
      { key: "rex", x: 860, y: 520, scale: 1.2, flipX: true, bob: true },
      { key: "arni-idle", x: 330, y: 520, scale: 1.4 },
    ],
  },
  {
    title: "…and he didn't leave empty-handed.",
    text: "He snuck into Nest Valley and stole the whole clutch of dino eggs!",
    sky: 0x1b1433,
    props: [
      { key: "rex", x: 760, y: 520, scale: 1.1, flipX: true },
      { key: "egg", x: 650, y: 330, scale: 1.4, bob: true },
      { key: "egg", x: 760, y: 300, scale: 1.4, bob: true },
      { key: "egg", x: 870, y: 330, scale: 1.4, bob: true },
    ],
  },
  {
    title: "The nest is empty.",
    text: "Every egg is a baby dino. Arni won't leave a single one behind.",
    sky: 0x2a6f8f,
    props: [
      { key: "goal-nest", x: 640, y: 520, scale: 2 },
      { key: "arni-idle", x: 360, y: 520, scale: 1.4 },
    ],
  },
  {
    title: "Welcome to Nest Valley!",
    text: "Your new home. Walk to a door and press JUMP to go in.",
    sky: 0x5ec8ff,
    props: [
      { key: "hub-door", x: 860, y: 540, scale: 1.6 },
      { key: "arni-idle", x: 480, y: 540, scale: 1.4, bob: true },
    ],
  },
];
