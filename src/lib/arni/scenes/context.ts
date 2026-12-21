import type Phaser from "phaser";
import type { Theme } from "../assets.js";
import type { Rect } from "../combat.js";
import type { PowerUpKind } from "../level/legend.js";
import type { Level } from "../level/parseLevel.js";
import type { PlayerState } from "../player.js";
import type { WaterContact } from "../water.js";

/**
 * What the level's systems (blocks, pickups, platforms, enemies) can see
 * and do. LevelScene implements it; systems never reach into each other.
 */
export interface LevelContext {
  host: Phaser.Scene;
  /** Visual theme of the current level (volcano or factory). */
  theme: Theme;
  /** From this column on, ground tiles use the airship deck art (see assets.groundTheme). */
  deckFromCol?: number;
  /** Current level grid — replaced (not mutated) when tiles change. */
  level: Level;
  arniBody: Phaser.Physics.Arcade.Body;
  /** Arni's body box right now. One shared object, refilled on every call: use it at once, never keep or change it (copy it if you need to). */
  arniRect(): Rect;
  player: PlayerState;
  jumpHeld(): boolean;
  /** Arni is Baby Arni right now (mouse holes let him through). */
  isBaby(): boolean;
  /** Arni is Mega Arni right now (giant, invincible: he beats minions he touches and smashes breakable blocks). */
  isMega(): boolean;
  /** Arni is wearing a jet pack right now. */
  hasJetPack(): boolean;
  /** `knock` scales the knockback (a charging Billy Ram hits hard). True only when the hit really cost a heart (not during i-frames, while dying, as Mega or Baby Arni, or blocked by a Woolly buddy). */
  hurtArni(fromDir: -1 | 0 | 1, knock?: number): boolean;
  /** Shoved by a shockwave toward `dir`: no damage, no steering for a moment. `power` scales it (1 = a Screamer's). */
  shoveArni(dir: -1 | 1, power?: number): void;
  /** How much of a Screamer's shove reaches Arni (1, or less with a sure-footed goat kid buddy: 0.5, 0.25 or 0 by rarity). */
  pushScale(): number;
  /** Set Arni down here (feet at `bottom`, centred on `cx`), not as a landing. */
  moveArni(cx: number, bottom: number): void;
  addCoins(n: number, at: { x: number; y: number }): void;
  /** `index`: which of the level's eggs (spawn order), so each is a specific baby. */
  collectEgg(at: { x: number; y: number }, index: number): void;
  /** An amber block cracked open with a power-up inside: pop it out. */
  releasePowerUp(kind: PowerUpKind, at: { x: number; y: number }): void;
  /** Arni touched a power-up pickup. */
  /** False when the bubble can't be taken right now (it stays put). */
  collectPowerUp(kind: PowerUpKind, at: { x: number; y: number }): boolean;
  sparks(x: number, y: number, n: number): void;
  /** Droplets thrown up (a splash). */
  splash(x: number, y: number, n: number): void;
  /** Lucky Amber (Arni 2 shop upgrade): coin amber sometimes holds a power-up. */
  readonly luckyAmber: boolean;
  /** How long a minion Arni froze stays frozen (the plesiosaur buddy stretches it). */
  readonly freezeMs: number;
  /** A placed minion was just beaten at this spot: Lucky Amber may drop a power bubble. */
  minionBeaten(at: { x: number; y: number }): void;
  /** A level-long SPECIAL (dig claws, ice breath) is held. */
  readonly holdsSpecial: boolean;
  /** Broken thin ice freezes over again (not on a boss's lake). */
  readonly thinIceRegrowMs: number;
  dust(x: number, y: number, n: number): void;
  /** Which of the level's eggs Arni has found so far this run (by egg index). */
  eggsFound(): readonly boolean[];
  /** The exit gate: Arni shrinks into it at (x, y) over `ms` (the level is already frozen). */
  enterGate(x: number, y: number, ms: number): void;
  /** How a body sits in the level's water (Arni 2 preview, the Lagoon); never in water without any. */
  waterAt(r: Rect): WaterContact;
}

export const centerX = (r: Rect): number => (r.left + r.right) / 2;
export const centerY = (r: Rect): number => (r.top + r.bottom) / 2;

/** Like `bodyRect`, but writes into `out` (reused each call: nothing allocated) and returns it. */
export function bodyRectInto(out: Rect, b: Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody): Rect {
  out.left = b.left;
  out.top = b.top;
  out.right = b.right;
  out.bottom = b.bottom;
  return out;
}

export function bodyRect(b: Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody): Rect {
  return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
}

/** One-way rule for branches: only catch things falling onto the top. */
export function landsOnTop(mover: Phaser.Physics.Arcade.Body, platformTop: number): boolean {
  const prevBottom = mover.prev.y + mover.height;
  return mover.velocity.y >= 0 && prevBottom <= platformTop + 6;
}

/**
 * One-way rule for moving slabs, measured relative to the slab: a rider
 * moving up *with* a rising slab is still on top of it.
 */
export function landsOnMovingTop(mover: Phaser.Physics.Arcade.Body, slab: Phaser.Physics.Arcade.Body): boolean {
  const prevBottom = mover.prev.y + mover.height;
  return mover.velocity.y - slab.velocity.y >= -1 && prevBottom <= slab.prev.y + 8;
}
