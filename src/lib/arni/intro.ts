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
  title: "…and he didn't leave empty-handed.",
  text: "He snuck into Nest Valley and stole the whole clutch of dino eggs!",
  sky: 0x1b1433,
  props: [
    { key: "rex", x: 760, y: 520, scale: 1.1, flipX: true },
    { key: "egg", x: 650, y: 330, scale: 1.4, bob: true },
    { key: "egg", x: 760, y: 300, scale: 1.4, bob: true },
    { key: "egg", x: 870, y: 330, scale: 1.4, bob: true },
  ],
};

const HOME = { title: "Welcome to Nest Valley!", sky: 0x5ec8ff };

/**
 * The cards for moving in, given how many eggs Arni held onto (hub.ts
 * moveIn). With eggs, they set up the loop: take them to the nest, hatch
 * them, and a baby can be your buddy. With none, they end at the doors.
 */
export function introCards(eggs: number): IntroCard[] {
  if (eggs <= 0) {
    return [
      ESCAPED,
      STOLE,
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
        ...HOME,
        text: "Your new home. Walk to a door and press JUMP to go in.",
        props: [
          { key: "hub-door", x: 860, y: 540, scale: 1.6 },
          { key: "arni-idle", x: 480, y: 540, scale: 1.4, bob: true },
        ],
      },
    ];
  }
  const shown = Math.min(eggs, 3);
  const eggProps: CardProp[] = [];
  for (let i = 0; i < shown; i++) eggProps.push({ key: "egg", x: 600 + i * 90, y: 470 - (i % 2) * 24, scale: 1.3, bob: true });
  return [
    ESCAPED,
    STOLE,
    {
      title: `But Arni held onto ${eggs === 1 ? "1 egg" : `${eggs} eggs`}!`,
      text: "Every egg is a baby dino. Hatch one and it can be your buddy!",
      sky: 0x2a6f8f,
      props: [{ key: "arni-idle", x: 420, y: 520, scale: 1.4, bob: true }, ...eggProps],
    },
    {
      ...HOME,
      text: "Your new home. Take your eggs to the nest and press JUMP!",
      props: [
        { key: "hub-nest", x: 840, y: 540, scale: 1.4 },
        { key: "arni-idle", x: 480, y: 540, scale: 1.4, bob: true },
      ],
    },
  ];
}
