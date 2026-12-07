/** End-of-level results. */
import { EXIT_ART } from "./exitArt.js";
import type { Score } from "./pickups.js";
import type { BossId } from "./bossDef.js";
import { KEEP_ART } from "./keepArt.js";
import { PEAKS_ART } from "./peaksArt.js";

/** Coins needed for the Coin Collector trophy in the test level. */
export const COIN_TROPHY = 40;

export interface Trophies {
  /** Finished the level its way: beat the boss, or reached the goal nest. */
  goal: boolean;
  eggs: boolean;
  /** The live game's third trophy. Few levels hold enough coins for it. */
  coins: boolean;
  /** Every minion beaten: Arni 2's third trophy, in place of coins (preview only). */
  foes: boolean;
}

/** Minions in the level (Mush splits included) and how many are still standing. */
export interface FoeCount {
  total: number;
  left: number;
}

export function trophies(score: Score, coinTarget: number, foes: FoeCount): Trophies {
  return {
    goal: true,
    eggs: score.eggsTotal > 0 && score.eggs >= score.eggsTotal,
    coins: score.coins >= coinTarget,
    foes: foes.total > 0 && foes.left === 0,
  };
}

export interface VictoryText {
  title: string;
  blurb: string;
  /** The first trophy: finishing the level its way. */
  goalTrophy: string;
  goalIcon: string;
}

/** Each boss as the victory screen and level map name it. */
export const BOSS_TITLES: Record<BossId, string> = { rex: "Rex", bananaSplit: "Banana Split", goatKing: "the Goat King" };

/** Each boss's picture, for its level's goal badge. */
export const BOSS_ICONS: Record<BossId, string> = { rex: "rex", bananaSplit: PEAKS_ART.bananaSplit, goatKing: KEEP_ART.goatKing };

/** What the victory screen says, by how the level ended (and, for a boss level, which boss: Rex by default). */
export function victoryText(opts: { goal: "boss" | "nest"; finale: boolean; secret?: boolean; boss?: BossId }): VictoryText {
  if (opts.goal === "boss" && opts.boss && opts.boss !== "rex" && !opts.secret) {
    const name = BOSS_TITLES[opts.boss];
    const blurb = opts.boss === "goatKing" ? "Crown off!\nThe goats cheer!" : "Hooray!\nOn you go!";
    return { title: `You beat ${name}!`, blurb, goalTrophy: `Beat ${name}`, goalIcon: BOSS_ICONS[opts.boss] };
  }
  if (opts.secret) {
    // Out through a secret exit (Avalanche Pass's cave): a level beaten all the same.
    return { title: "You found a secret trail!", blurb: "Goats went this way…\nOn to Goat Keep!", goalTrophy: "Reach the Gate", goalIcon: EXIT_ART.portalFrame };
  }
  if (opts.goal === "nest") {
    const blurb = opts.finale ? "Safe and sound!\nYou made it all the way!" : "Safe and sound!\nOn to the next level!";
    return { title: "Eggs home!", blurb, goalTrophy: "Reach the Gate", goalIcon: EXIT_ART.portalFrame };
  }
  if (opts.finale) {
    return { title: "Rex is beaten for good!", blurb: "You saved every\nbanana. Hooray!", goalTrophy: "Beat Rex", goalIcon: "rex" };
  }
  return { title: "You beat Rex!", blurb: "Rex will be back…\non to the next level!", goalTrophy: "Beat Rex", goalIcon: "rex" };
}
