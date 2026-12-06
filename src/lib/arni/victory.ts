/** End-of-level results. */
import type { Score } from "./pickups.js";

/** Coins needed for the Coin Collector trophy in the test level. */
export const COIN_TROPHY = 40;

export interface Trophies {
  /** Finished the level its way: beat the boss, or reached the goal nest. */
  goal: boolean;
  eggs: boolean;
  coins: boolean;
}

export function trophies(score: Score, coinTarget: number): Trophies {
  return {
    goal: true,
    eggs: score.eggsTotal > 0 && score.eggs >= score.eggsTotal,
    coins: score.coins >= coinTarget,
  };
}

export interface VictoryText {
  title: string;
  blurb: string;
  /** The first trophy: finishing the level its way. */
  goalTrophy: string;
  goalIcon: string;
}

/** What the victory screen says, by how the level ended. */
export function victoryText(opts: { goal: "boss" | "nest"; finale: boolean }): VictoryText {
  if (opts.goal === "nest") {
    const blurb = opts.finale ? "Safe and sound!\nYou made it all the way!" : "Safe and sound!\nOn to the next level!";
    return { title: "Nest reached!", blurb, goalTrophy: "Reach the Nest", goalIcon: "goal-nest" };
  }
  if (opts.finale) {
    return { title: "Rex is beaten for good!", blurb: "You saved every\nbanana. Hooray!", goalTrophy: "Beat Rex", goalIcon: "rex" };
  }
  return { title: "You beat Rex!", blurb: "Rex will be back…\non to the next level!", goalTrophy: "Beat Rex", goalIcon: "rex" };
}
