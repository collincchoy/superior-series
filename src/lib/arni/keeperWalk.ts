/**
 * The very first time the World Hub opens (Arni 2, preview only), Arni walks
 * over to Nana Tess by himself and she explains buddies (nestKeeper.ts
 * `buddyGuide`), then the walkthrough (tour.ts) carries on. Pure: LevelScene
 * feeds the steps' input to Arni in place of the player's.
 */
import { emptyInput, type PlayerInput } from "./input.js";
import type { SaveData } from "./save.js";
import { tourStep } from "./tour.js";

export const KEEPER_WALK = {
  /** A look at the hub ("Welcome home") before he sets off. */
  waitMs: 1100,
  /** How near her he lets go (px, middle to middle); he slides on about 45 px, to stand just beside her. */
  reach: 140,
  /** Standing still beside her before she talks. */
  settleMs: 350,
  /** Something in the way: she talks from here anyway. */
  giveUpMs: 6000,
} as const;

export interface KeeperWalk {
  ms: number;
  /** Time spent beside her. */
  besideMs: number;
}

export function newKeeperWalk(): KeeperWalk {
  return { ms: 0, besideMs: 0 };
}

/** The hub just opened: is this the visit where he walks over? Never when it opens at a chosen spot (a door, the nest…). */
export function keeperTalkDue(s: SaveData, hub: object): boolean {
  return !s.keeperTalkSeen && tourStep(s) !== null && Object.keys(hub).length === 0;
}

export function markKeeperTalk(s: SaveData): SaveData {
  return s.keeperTalkSeen ? s : { ...s, keeperTalkSeen: true };
}

/** One frame of the walk. `talk`: he's there, open her guide. */
export function keeperWalkStep(w: KeeperWalk, dtMs: number, arniX: number, keeperX: number): { walk: KeeperWalk; input: PlayerInput; talk: boolean } {
  const K = KEEPER_WALK;
  const ms = w.ms + dtMs;
  const input = emptyInput();
  if (ms < K.waitMs) return { walk: { ms, besideMs: 0 }, input, talk: false };
  const dx = keeperX - arniX;
  const beside = w.besideMs > 0 || Math.abs(dx) <= K.reach;
  if (!beside) {
    input.left = dx < 0;
    input.right = dx > 0;
  }
  const besideMs = beside ? w.besideMs + dtMs : 0;
  return { walk: { ms, besideMs }, input, talk: besideMs >= K.settleMs || ms >= K.giveUpMs };
}
