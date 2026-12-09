/** End-of-level results. */
import { EXIT_ART } from "./exitArt.js";
import type { Score } from "./pickups.js";
import type { BossId } from "./bossDef.js";
import { BOSS_INFO } from "./bossInfo.js";
import { KEEP_EXIT_LABEL } from "./goatStatue.js";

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
  /** The picture beside Arni. */
  art: { texture: string; scale: number };
}

/** What the victory screen says and shows, by how the level ended (and, for a boss level, which boss: Rex by default). */
export function victoryText(opts: { goal: "boss" | "nest"; finale: boolean; secret?: boolean; boss?: BossId }): VictoryText {
  const nest = { texture: "goal-nest", scale: 1 };
  if (opts.secret) {
    // Out through a secret exit (Avalanche Pass's cave): a level beaten all the same.
    return { title: "You found a secret trail!", blurb: "Goats went this way…\nOn to Goat Keep!", goalTrophy: "Reach the Gate", goalIcon: EXIT_ART.portalFrame, art: nest };
  }
  if (opts.goal === "nest") {
    const blurb = opts.finale ? "Safe and sound!\nYou made it all the way!" : "Safe and sound!\nOn to the next level!";
    return { title: "Eggs home!", blurb, goalTrophy: "Reach the Gate", goalIcon: EXIT_ART.portalFrame, art: nest };
  }
  const boss = BOSS_INFO[opts.boss ?? "rex"];
  const won = opts.finale && boss.finale ? boss.finale : { title: `You beat ${boss.title}!`, blurb: boss.victoryBlurb };
  return { ...won, goalTrophy: `Beat ${boss.title}`, goalIcon: boss.icon, art: boss.victoryArt };
}

// ── The end card's layout and buttons ──────────────────────────────

/** The end card's layout (px, from the card's centre). */
export const ENDCARD = {
  // Even spacing: about 30 px (as drawn) above the title, between each block and under the
  // buttons; the time sits a tighter 12 px over the trophies it belongs to.
  width: 640,
  height: 548,
  titleY: -222,
  /** Arni (left) and the level's picture (right), each fitted inside a box `2 × artHalfW` square. */
  artX: 220,
  artY: -120,
  artHalfW: 72,
  /** The blurb between them: wrapped to this width, shrunk until it fits this height. */
  blurbW: 270,
  blurbMaxH: 120,
  timeY: -20,
  /** The trophy medals' centre (their captions and notes hang below). */
  trophyY: 50,
  buttonY: 214,
  buttonW: 282,
  buttonH: 60,
  buttonGap: 20,
} as const;

export type EndButtonId = "map" | "next" | "keepExit";

export interface EndButton {
  id: EndButtonId;
  label: string;
  /** The highlighted one Enter / Space press. */
  main: boolean;
}

/**
 * The end card's buttons, left to right: Map, then the main action on the
 * right (on to the next level, along a secret trail, or out of the Keep after
 * the Goat King). With nowhere to go next, Map is the main button.
 */
export function endButtons(o: { next: boolean; secret: boolean; toStatue: boolean }): EndButton[] {
  const go: EndButton | null = o.toStatue ? { id: "keepExit", label: KEEP_EXIT_LABEL, main: true } : o.next ? { id: "next", label: o.secret ? "Follow it ▶" : "Next Level ▶", main: true } : null;
  return go ? [{ id: "map", label: "Map", main: false }, go] : [{ id: "map", label: "Map", main: true }];
}
