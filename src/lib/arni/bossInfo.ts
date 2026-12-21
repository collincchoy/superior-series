/**
 * How each boss is shown: its name over the health bar, how the victory
 * screen and level map call it, its badge and victory pictures, and what the
 * victory screen says. One entry per boss, so a new boss can't be left out
 * (and nothing else has to ask which boss it is).
 */
import type { BossId } from "./bossDef.js";
import { KEEP_ART } from "./keepArt.js";
import { PEAKS_ART } from "./peaksArt.js";
import { PLANTAIN_ART } from "./plantainArt.js";
import { SKY_REX_ART } from "./skyRexArt.js";

export interface BossInfo {
  /** Over the boss's health bar. */
  name: string;
  /** In "You beat …!" and "Beat …". */
  title: string;
  /** Its level's goal badge (level map and victory trophy). */
  icon: string;
  /** Under the victory screen's title. */
  victoryBlurb: string;
  /** The picture beside Arni on the victory screen. */
  victoryArt: { texture: string; scale: number };
  /** Beating it on the game's last level (v1's Rex on his throne). */
  finale?: { title: string; blurb: string };
  /** Beating it for the first time from the World Hub (Arni 2): the story goes on, he escapes. */
  finaleFirst?: { title: string; blurb: string };
  /** The same level replayed (the boss escaped in the story, so "for good" no longer fits). */
  finaleAgain?: { title: string; blurb: string };
}

export const BOSS_INFO: Record<BossId, BossInfo> = {
  rex: {
    name: "REX",
    title: "Rex",
    icon: "rex",
    victoryBlurb: "Rex will be back…\non to the next level!",
    victoryArt: { texture: "rex-defeated", scale: 0.75 },
    finale: { title: "Rex is beaten for good!", blurb: "You saved every\nbanana. Hooray!" },
    finaleFirst: { title: "You beat Rex!", blurb: "But he ran out the back\nof his factory…" },
    finaleAgain: { title: "Rex got away… again!", blurb: "You beat him once more.\nHe'll be back!" },
  },
  bananaSplit: {
    name: "BANANA SPLIT",
    title: "Banana Split",
    icon: PEAKS_ART.bananaSplit,
    victoryBlurb: "Hooray!\nOn you go!",
    victoryArt: { texture: PEAKS_ART.bananaSplit, scale: 0.55 },
  },
  goatKing: {
    name: "GOAT KING",
    title: "the Goat King",
    icon: KEEP_ART.goatKing,
    victoryBlurb: "Crown off!\nThe goats cheer!",
    victoryArt: { texture: KEEP_ART.goatKing, scale: 0.55 },
  },
  plantain: {
    name: "CAPTAIN PLANTAIN",
    title: "Captain Plantain",
    icon: PLANTAIN_ART.idle,
    victoryBlurb: "Shiver me timbers!\nThe ship is yours!",
    victoryArt: { texture: PLANTAIN_ART.defeated, scale: 0.55 },
  },
  skyRex: {
    name: "SKY REX",
    title: "Sky Rex",
    icon: SKY_REX_ART.idle,
    victoryBlurb: "Sky Rex is grounded!\nThe Golden Egg is yours!",
    victoryArt: { texture: SKY_REX_ART.defeated, scale: 0.55 },
  },
};
