/**
 * World 5's two minions (Arni 2 preview only): the pure rules the Enemies
 * system needs beyond their AI (enemyAi.ts): which frame each pose uses, who
 * can hurt Arni, and how a Balloon Bunch pops.
 *
 * Bananacopter: flies a sine-wave patrol and ignores gravity. Stomp it or
 * whip it; touching it from the side hurts.
 *
 * Balloon Bunch: a Bunchling under 2 balloons, floating in place. Any hit
 * (whip, fire roar, stomp) pops one balloon; the second sets it free and it
 * drops as a normal Bunchling. The balloons are its hit points
 * (combat.ts enemyMaxHp), so it is still one foe for the All baddies trophy.
 */
import { newEnemy, type Enemy } from "./combat.js";
import type { MinionKind } from "./enemyAi.js";
import { SKY_MINION_ART, type SkyMinionArtKey } from "./skyMinionArt.js";

export const SKY_MINION_KINDS = ["bananacopter", "balloonBunch"] as const;
export type SkyMinionKind = (typeof SKY_MINION_KINDS)[number];

export function isSkyMinion(kind: MinionKind): kind is SkyMinionKind {
  return (SKY_MINION_KINDS as readonly string[]).indexOf(kind) >= 0;
}

/** A Balloon Bunch floats under this many balloons. */
export const BALLOONS = 2;

/** How many balloons it still has (a Balloon Bunch's hit points; 0 for anything else). */
export function balloonsLeft(e: Enemy): number {
  return e.kind === "balloonBunch" ? e.hp : 0;
}

/**
 * One hit pops one balloon, however hard it was (a sword whip too). `drops`: that was the last one, so it
 * falls and becomes a Bunchling. The returned enemy is the Balloon Bunch after the pop (never `defeated`:
 * a Bunchling takes its place).
 */
export function popBalloon(e: Enemy): { enemy: Enemy; drops: boolean } {
  const hp = Math.max(0, e.hp - 1);
  return { enemy: { ...e, hp }, drops: hp === 0 };
}

/** The frame for this minion (null: not a Sky minion). `balloons`: a Balloon Bunch's left; `nowMs` spins the propeller. */
export function skyMinionTexture(kind: MinionKind, balloons: number, nowMs: number): SkyMinionArtKey | null {
  const S = SKY_MINION_ART;
  switch (kind) {
    case "bananacopter":
      return Math.floor(nowMs / 70) % 2 === 0 ? S.bananacopter : S.bananacopterSpin;
    case "balloonBunch":
      return balloons >= BALLOONS ? S.balloonBunch : S.balloonBunchOne;
    default:
      return null;
  }
}

/** A Bunchling freed from its balloons can't be hit for this long, so the swing, roar or shatter that freed it doesn't beat it too. */
export const DROP_IMMUNITY_MS = 400;

/** Still inside its hit immunity (`ms` left)? */
export function hitImmune(ms: number): boolean {
  return ms > 0;
}

/** What replaces a Balloon Bunch that has lost its last balloon: a normal Bunchling that is still the same one placed foe. */
export function droppedBunchling(from: { placed: boolean }): { kind: "bunchling"; placed: boolean; enemy: Enemy } {
  return { kind: "bunchling", placed: from.placed, enemy: newEnemy("bunchling") };
}

/** Shattering a frozen Balloon Bunch pops every balloon at once: it drops (and is not beaten). */
export function shatterPop(e: Enemy): { enemy: Enemy; drops: true } {
  return { enemy: { ...e, hp: 0 }, drops: true };
}

/** One propeller sound at a time: only near Arni (`dx`, `dy` px away), and `gapMs` after the last one anywhere. */
export const WHIRR = { nearX: 600, nearY: 400, gapMs: 1100 } as const;

export function whirrAudible(dx: number, dy: number, lastAtMs: number, nowMs: number): boolean {
  return Math.abs(dx) <= WHIRR.nearX && Math.abs(dy) <= WHIRR.nearY && nowMs - lastAtMs >= WHIRR.gapMs;
}
