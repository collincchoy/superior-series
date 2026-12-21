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
export function victoryText(opts: { goal: "boss" | "nest"; finale: boolean; secret?: boolean; boss?: BossId; movedIn?: boolean; /** This level had been beaten before this run. */ beaten?: boolean; /** The world is done: the World Hub is next, not another level. */ toHub?: boolean }): VictoryText {
  const text = howItEnded(opts);
  return opts.toHub ? { ...text, blurb: text.blurb.replace(/on to the next level!/i, "Off to the World Hub!") } : text;
}

function howItEnded(opts: { goal: "boss" | "nest"; finale: boolean; secret?: boolean; boss?: BossId; movedIn?: boolean; beaten?: boolean }): VictoryText {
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
  const finale = (opts.movedIn ? (opts.beaten ? boss.finaleAgain : boss.finaleFirst) : undefined) ?? boss.finale;
  const won = opts.finale && finale ? finale : { title: `You beat ${boss.title}!`, blurb: boss.victoryBlurb };
  return { ...won, goalTrophy: `Beat ${boss.title}`, goalIcon: boss.icon, art: boss.victoryArt };
}

// ── The end card's layout and buttons ──────────────────────────────

/** The end card's fixed sizes and spacing (px). Where things go is worked out from what's in it (endCardLayout). */
export const ENDCARD = {
  width: 640,
  /** Each picture (Arni, the level's) is fitted inside a box `2 × artHalfW` square. */
  artHalfW: 72,
  /** The blurb between them: wrapped to this width, shrunk until it fits this height. */
  blurbW: 260,
  blurbMaxH: 120,
  buttonW: 282,
  buttonH: 60,
  buttonGap: 20,
  // Spacing, top to bottom (boxes as Phaser measures them; a title's box has
  // stroke padding, so its 9 px to the pictures looks like the others' 30).
  top: 17,
  titleH: 70,
  titleToRow: 9,
  rowToTime: 16,
  timeH: 24,
  /** Between the time row's pieces: "Time: 0:57 · Best: 0:49", "New best!", the stopwatch. */
  timeGap: 14,
  /** The stopwatch medal beside the time (preview, levels with a target time). */
  stopwatchR: 16,
  timeToMedals: 12,
  medalR: 44,
  /** From a trophy medal's centre to the bottom of its note ("Tap to hatch!"), or of its caption when no trophy has a note. */
  medalToNoteBottom: 99,
  medalToCaptionBottom: 80,
  trophiesToButtons: 34,
  bottom: 30,
  /** Between the blurb and each picture. */
  artGap: 24,
} as const;

export interface EndCardContent {
  /** The blurb's size as wrapped. */
  blurbW: number;
  blurbH: number;
  /** Half the width of each picture as drawn (Arni on the left, the level's on the right), and the taller one's height. */
  leftHalfW: number;
  rightHalfW: number;
  artH: number;
  /** Some trophy has a note under its caption ("Tap to hatch!"). */
  notes: boolean;
}

export interface EndCardLayout {
  height: number;
  titleY: number;
  /** The middle row's centre: the pictures and the blurb. */
  rowY: number;
  leftX: number;
  rightX: number;
  timeY: number;
  /** The trophy medals' centre (captions and notes hang below). */
  trophyY: number;
  buttonY: number;
}

/**
 * Where everything on the end card goes (from its centre), so the card is only
 * as tall as its middle row needs and Arni and the level's picture sit just
 * beside the blurb (closer when it's short), never past the card's edge.
 */
export function endCardLayout(c: EndCardContent): EndCardLayout {
  const L = ENDCARD;
  const rowH = Math.max(c.artH, c.blurbH);
  const trophyH = L.medalR + (c.notes ? L.medalToNoteBottom : L.medalToCaptionBottom);
  const height = L.top + L.titleH + L.titleToRow + rowH + L.rowToTime + L.timeH + L.timeToMedals + trophyH + L.trophiesToButtons + L.buttonH + L.bottom;
  let y = -height / 2 + L.top;
  const titleY = y + L.titleH / 2;
  y += L.titleH + L.titleToRow;
  const rowY = y + rowH / 2;
  y += rowH + L.rowToTime;
  const timeY = y + L.timeH / 2;
  y += L.timeH + L.timeToMedals;
  const trophyY = y + L.medalR;
  y += trophyH + L.trophiesToButtons;
  const buttonY = y + L.buttonH / 2;
  const edge = L.width / 2 - 12;
  const beside = (halfW: number) => Math.min(c.blurbW / 2 + L.artGap + halfW, edge - halfW);
  return { height, titleY, rowY, leftX: -beside(c.leftHalfW), rightX: beside(c.rightHalfW), timeY, trophyY, buttonY };
}

export interface TimeRowLayout {
  /** Centre x of each piece; null when it isn't shown. */
  timeX: number;
  tagX: number | null;
  badgeX: number | null;
}

/**
 * The time row, left to right: the time line, "New best!" (`tagW`, 0 when not
 * shown) and the stopwatch badge with its target (`badgeW`, 0 when the level
 * has no target), `timeGap` apart and centred on the card.
 */
export function timeRowLayout(w: { timeW: number; tagW: number; badgeW: number }): TimeRowLayout {
  const pieces = [w.timeW, w.tagW, w.badgeW];
  const shown = pieces.filter((p) => p > 0);
  const total = shown.reduce((a, b) => a + b, 0) + (shown.length - 1) * ENDCARD.timeGap;
  let x = -total / 2;
  const centres = pieces.map((p) => {
    if (p <= 0) return null;
    const c = x + p / 2;
    x += p + ENDCARD.timeGap;
    return c;
  });
  return { timeX: centres[0] ?? 0, tagX: centres[1], badgeX: centres[2] };
}

/** The victory screen's main button after Sky Rex. */
export const ENDING_LABEL = "The ending ▶";

/** Through Starry Night's painting frame: the spin into the concert. */
export const CONCERT_LABEL = "Into the painting ▶";

export type EndButtonId = "map" | "retry" | "next" | "hub" | "keepExit" | "ending" | "concert";

export interface EndButton {
  id: EndButtonId;
  label: string;
  /** The highlighted one Enter / Space press. */
  main: boolean;
}

/** One button's width on the end card: wide when alone, narrower so 3 fit side by side. */
export function endButtonW(count: number): number {
  if (count >= 3) return Math.floor((ENDCARD.width - 24 - (count - 1) * ENDCARD.buttonGap) / count);
  return count > 1 ? ENDCARD.buttonW : ENDCARD.buttonW + 40;
}

/**
 * The end card's buttons, left to right: Map, Retry (preview: only while the
 * level still has a missing trophy), then the main action on the right (on to
 * the next level, along a secret trail, home to the World Hub at the end of a world, or out of the Keep after the Goat
 * King). With nowhere to go next, Map is the main button, or Retry when
 * a trophy is missing. After Sky Rex and out of the Keep there is no Retry.
 */
export function endButtons(o: { next: boolean; secret: boolean; toStatue: boolean; ending?: boolean; concert?: boolean; missing?: boolean; /** The world is done (moved into the World Hub): home, instead of the next world's first level. */ toHub?: boolean }): EndButton[] {
  // Beating Sky Rex: the ending is the way on (it ends in the hub), so it is the only button.
  if (o.ending) return [{ id: "ending", label: ENDING_LABEL, main: true }];
  // Out through Starry Night's painting frame: into the painting, to the concert (it ends back in the hub by Brent).
  if (o.concert) return [{ id: "concert", label: CONCERT_LABEL, main: true }];
  const go: EndButton | null = o.toStatue ? { id: "keepExit", label: KEEP_EXIT_LABEL, main: true } : o.next ? { id: "next", label: o.secret ? "Follow it ▶" : "Next Level ▶", main: true } : o.toHub ? { id: "hub", label: "World Hub ▶", main: true } : null;
  const retry = o.missing && !o.toStatue;
  if (go) return retry ? [{ id: "map", label: "Map", main: false }, { id: "retry", label: "Retry", main: false }, go] : [{ id: "map", label: "Map", main: false }, go];
  return retry ? [{ id: "map", label: "Map", main: false }, { id: "retry", label: "Retry", main: true }] : [{ id: "map", label: "Map", main: true }];
}
