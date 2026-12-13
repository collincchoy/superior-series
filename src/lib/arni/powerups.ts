/**
 * Timed power-ups from amber blocks: v1's fire roar, ground pound and sword,
 * and Arni 2's movement powers (wings, claws, jet pack, dig, ice breath, swim fins, the Baby Arni transform, and the Mega Arni transform; preview only).
 * (The extra heart is instant — see health.heal.)
 *
 * Arni's base moves never change; a power either adds a move to the buttons
 * Arni already has ("contextual": pound is ↓ in mid-air, sword rides the whip),
 * changes Arni's form ("transform"), or uses the one SPECIAL button, which
 * does whatever the current SPECIAL power does and is hidden when none is on.
 */
import type { PowerUpKind } from "./level/legend.js";
import { MEGA } from "./tuning.js";

export type TimedPower = Exclude<PowerUpKind, "heart">;
/** v1's powers: the only ones the live game, the Power Pack and Lucky Amber hand out. */
export const CLASSIC_POWERS = ["fire", "pound", "sword"] as const satisfies readonly TimedPower[];
export type ClassicPower = (typeof CLASSIC_POWERS)[number];
/** Arni 2's movement powers (preview only), placed by the levels that need them. */
export const NEW_POWERS = ["wings", "claws", "jetpack", "dig", "iceBreath", "fins", "baby"] as const satisfies readonly TimedPower[];
/**
 * Power-ups that are new but TIMED, like v1's (preview only): Mega Arni, a transform for 10 s.
 * Not in NEW_POWERS: that list is the movement powers (level-long, and what the level lint counts on).
 */
export const NEW_TIMED_POWERS = ["mega"] as const satisfies readonly TimedPower[];
export const TIMED_POWERS: readonly TimedPower[] = [...CLASSIC_POWERS, ...NEW_POWERS, ...NEW_TIMED_POWERS];

export type PowerSlot = "special" | "contextual" | "transform";

export interface PowerInfo {
  slot: PowerSlot;
  /** SPECIAL powers: the touch button's label and ring color. */
  button?: { label: string; color: number };
}

export const POWER_INFO: Record<TimedPower, PowerInfo> = {
  fire: { slot: "special", button: { label: "FIRE", color: 0xff7a2e } },
  pound: { slot: "contextual" },
  sword: { slot: "contextual" },
  wings: { slot: "contextual" }, // hold JUMP while falling to glide
  claws: { slot: "contextual" }, // push into a wall to cling and climb; JUMP kicks off
  jetpack: { slot: "special", button: { label: "JET", color: 0x5fd0ff } },
  dig: { slot: "special", button: { label: "DIG", color: 0xc98a4a } },
  iceBreath: { slot: "special", button: { label: "ICE", color: 0x8fe3ff } },
  fins: { slot: "contextual" }, // swim fast in any direction with the arrows; does nothing out of water
  baby: { slot: "transform" }, // tiny Arni in a diaper: smaller body, floaty jump, fits mouse holes; a hit turns him back
  mega: { slot: "transform" }, // giant Arni for 10 s: invincible, smashes minions and breakable blocks (megaArni.ts)
};

export interface PowerAsset {
  key: string;
  file: string;
  width: number;
  height: number;
}

/** Arni's power gear, drawn as layers at a fixed spot on him (so it fits every colour). */
export const WINGS_KEY = "arni-wings";
export const CLAWS_KEY = "arni-claws";
export const JETPACK_KEY = "arni-jetpack";
export const FINS_KEY = "arni-fins";
/** Dig claws' shovel, swooped from its grip (the scene sets the origin). */
export const SHOVEL_KEY = "arni-shovel";

/** Art for the new powers (preview only; v1's are in the live manifest): pickup/badge icons, and Arni's gear. */
export function powerAssetList(): PowerAsset[] {
  // Ice breath's icon is Frozen Peaks art (peaks/), drawn with the rest of World 3.
  const icons = NEW_POWERS.map((k) => ({
    key: `powerup-${k}`,
    file: k === "iceBreath" ? "peaks/powerup-ice-breath.svg" : `powerup-${k}.svg`,
    width: 48,
    height: 48,
  }));
  return [
    ...icons,
    { key: "powerup-mega", file: "powerup-mega.svg", width: 48, height: 48 },
    { key: WINGS_KEY, file: "arni-wings.svg", width: 96, height: 64 },
    { key: CLAWS_KEY, file: "arni-claws.svg", width: 36, height: 60 },
    { key: JETPACK_KEY, file: "arni-jetpack.svg", width: 40, height: 58 },
    { key: FINS_KEY, file: "arni-fins.svg", width: 64, height: 40 },
    { key: SHOVEL_KEY, file: "shovel.svg", width: 32, height: 72 },
  ];
}

export const POWER = {
  durationMs: 20000,
  fireCooldownMs: 350,
  fireSpeed: 680,
  fireLifeMs: 900,
  swordReachMult: 1.9,
  swordDamage: 2,
  /** Jet pack: a full tank of thrust, refilled on the ground (fuel ms per ms). */
  jetFuelMs: 1600,
  jetRefillPerMs: 1.5,
  digCooldownMs: 250,
  breathCooldownMs: 450,
} as const;

export interface Powers {
  /** Time left on each power (0 = not active). */
  timers: Record<TimedPower, number>;
  /** The time each power was last granted for (perk and upgrade included): what the HUD ring divides by. */
  grantedMs: Record<TimedPower, number>;
  fireCooldownMs: number;
  /** Jet pack thrust left (ms). */
  jetFuelMs: number;
  digCooldownMs: number;
  breathCooldownMs: number;
  /**
   * Tough powers (the plesiosaur perk, preview): hits the held classic powers can still survive.
   * Set when a classic power is picked up (`refillTough`), spent by `takeHit`; meaningless with none held.
   */
  toughLeft: number;
}

/**
 * Arni 2's movement powers last until the end of the level (levels need them
 * to get through, and their amber only gives once). v1's three stay timed.
 */
export function lastsWholeLevel(kind: TimedPower): boolean {
  return (NEW_POWERS as readonly TimedPower[]).indexOf(kind) >= 0;
}

/** A level-long power's "time left": never runs out, and every `> 0` check still works. */
const WHOLE_LEVEL = Number.POSITIVE_INFINITY;

function isClassic(kind: TimedPower): boolean {
  return (CLASSIC_POWERS as readonly TimedPower[]).indexOf(kind) >= 0;
}

/** Is `kind` a classic power held until Arni takes a hit (preview)? Never true for a level-long power or Mega. */
export function isUntilHit(p: Powers, kind: TimedPower): boolean {
  return isClassic(kind) && p.timers[kind] === WHOLE_LEVEL;
}

export function holdsUntilHit(p: Powers): boolean {
  for (const k of CLASSIC_POWERS) if (p.timers[k] === WHOLE_LEVEL) return true;
  return false;
}

/**
 * Arni took a hit (a heart lost, a pit or the avalanche too; not one a buddy's fluff guard or a Baby Arni pop absorbed):
 * the until-hit powers are gone. `p` itself when none is held.
 */
export function loseHitPowers(p: Powers): Powers {
  if (!holdsUntilHit(p)) return p;
  const timers = { ...p.timers };
  for (const k of CLASSIC_POWERS) if (timers[k] === WHOLE_LEVEL) timers[k] = 0;
  return { ...p, timers };
}

/**
 * Arni took a hit (heart lost; a pit or the avalanche too). Tough powers: a held classic power spends a
 * charge and stays; with none left, `loseHitPowers`. `fatal` (the last heart) with Sticky Powers keeps the
 * power and its charges for the game over. `p` itself when no classic power is held.
 */
export function takeHit(p: Powers, opts: { sticky: boolean; fatal: boolean }): Powers {
  if (!holdsUntilHit(p)) return p;
  if (opts.fatal) return opts.sticky ? p : loseHitPowers(p); // the last heart: a charge would be wasted on the game over
  if (p.toughLeft > 0) return { ...p, toughLeft: p.toughLeft - 1 };
  return loseHitPowers(p);
}

/** A classic power was just picked up: it carries `hits` charges (Tough powers). `p` itself when none is held. */
export function refillTough(p: Powers, hits: number): Powers {
  if (!holdsUntilHit(p) || p.toughLeft === hits) return p;
  return { ...p, toughLeft: hits };
}

export function initialPowers(): Powers {
  const timers = {} as Record<TimedPower, number>;
  const grantedMs = {} as Record<TimedPower, number>;
  for (const k of TIMED_POWERS) {
    timers[k] = 0;
    grantedMs[k] = k === "mega" ? MEGA.durationMs : POWER.durationMs;
  }
  return { timers, grantedMs, fireCooldownMs: 0, jetFuelMs: POWER.jetFuelMs, digCooldownMs: 0, breathCooldownMs: 0, toughLeft: 0 };
}

/**
 * `durationMs`: longer with the plesiosaur buddy (buddy.ts powerDuration);
 * ignored for the level-long movement powers.
 * Arni holds one SPECIAL power and one transform at a time: a new one
 * replaces the old. Contextual powers stack. The exception: a timed SPECIAL
 * (a fire roar) sits on top of a level-long one, which comes back when it
 * wears off, so a lucky-amber fire roar never takes away the jet pack a
 * level needs.
 * `untilHit` (preview): a classic power (fire, pound, sword) lasts until Arni takes a hit instead of
 * `durationMs`. Its timer is `Infinity`, like a level-long power's, so every `> 0` check and `tickPowers`
 * keep working; `isUntilHit` tells the two apart. Mega and the movement powers ignore it.
 */
export function grantPower(
  p: Powers,
  kind: PowerUpKind,
  durationMs: number = kind === "mega" ? MEGA.durationMs : POWER.durationMs,
  untilHit = false,
): Powers {
  if (kind === "heart") return p;
  const slot = POWER_INFO[kind].slot;
  const long = lastsWholeLevel(kind);
  const timers = { ...p.timers };
  // A transform ends any other transform, timed or level-long (Baby Arni and Mega Arni).
  if (slot !== "contextual")
    for (const k of TIMED_POWERS) if (POWER_INFO[k].slot === slot && (long || slot === "transform" || !lastsWholeLevel(k))) timers[k] = 0;
  timers[kind] = long || (untilHit && isClassic(kind)) ? WHOLE_LEVEL : durationMs;
  const grantedMs = { ...p.grantedMs, [kind]: durationMs };
  return { ...p, timers, grantedMs, jetFuelMs: kind === "jetpack" ? POWER.jetFuelMs : p.jetFuelMs };
}

/** Is a level-long SPECIAL (jet pack, dig claws, ice breath) held? A classic fire must never sit on top of it. */
export function holdsLevelLongSpecial(p: Powers): boolean {
  for (const k of TIMED_POWERS) if (POWER_INFO[k].slot === "special" && lastsWholeLevel(k) && p.timers[k] > 0) return true;
  return false;
}

export function hasPower(p: Powers, kind: TimedPower): boolean {
  return p.timers[kind] > 0;
}

export function powerTimeLeft(p: Powers, kind: TimedPower): number {
  return p.timers[kind];
}

export function tickPowers(p: Powers, dtMs: number): Powers {
  const timers = { ...p.timers };
  for (const k of TIMED_POWERS) timers[k] = Math.max(0, timers[k] - dtMs);
  return {
    ...p,
    timers,
    fireCooldownMs: Math.max(0, p.fireCooldownMs - dtMs),
    digCooldownMs: Math.max(0, p.digCooldownMs - dtMs),
    breathCooldownMs: Math.max(0, p.breathCooldownMs - dtMs),
  };
}

/**
 * Running out of hearts: the timed powers are lost, the level-long ones stay (with a full tank).
 * `keepUntilHit` (Sticky Powers, preview): classic powers held until a hit stay too, with their charges.
 */
export function loseTimedPowers(p: Powers, keepUntilHit = false): Powers {
  const timers = { ...p.timers };
  for (const k of TIMED_POWERS) if (!lastsWholeLevel(k) && !(keepUntilHit && isUntilHit(p, k))) timers[k] = 0;
  return { ...initialPowers(), timers, grantedMs: p.grantedMs, toughLeft: keepUntilHit && holdsUntilHit(p) ? p.toughLeft : 0 };
}

/** How full a power's HUD badge ring is (0..1): full for a level-long power. `of`: the full time (v1's 20 s; Mega's is 10 s). */
export function badgeFraction(timeLeft: number, of: number = POWER.durationMs): number {
  if (!(of > 0)) of = POWER.durationMs;
  return Math.max(0, Math.min(1, timeLeft / of));
}

/** Try to shoot a fireball. */
export function tryFire(p: Powers): { powers: Powers; fired: boolean } {
  if (!hasPower(p, "fire") || p.fireCooldownMs > 0) return { powers: p, fired: false };
  return { powers: { ...p, fireCooldownMs: POWER.fireCooldownMs }, fired: true };
}

/** Jet pack: is there thrust to give (it's what SPECIAL does right now, and the tank isn't empty)? */
export function canThrust(p: Powers): boolean {
  return specialPower(p) === "jetpack" && p.jetFuelMs > 0;
}

/** Thrusting burns fuel; standing on the ground refills it. */
export function burnJetFuel(p: Powers, thrusting: boolean, grounded: boolean, dtMs: number): Powers {
  if (thrusting) return { ...p, jetFuelMs: Math.max(0, p.jetFuelMs - dtMs) };
  if (grounded) return { ...p, jetFuelMs: Math.min(POWER.jetFuelMs, p.jetFuelMs + dtMs * POWER.jetRefillPerMs) };
  return p;
}

/** Dig claws: one dig per press, with a short wait between. */
export function tryDig(p: Powers): { powers: Powers; dug: boolean } {
  if (!hasPower(p, "dig") || p.digCooldownMs > 0) return { powers: p, dug: false };
  return { powers: { ...p, digCooldownMs: POWER.digCooldownMs }, dug: true };
}

/** Ice breath: one puff per press, with a short wait between. */
export function tryBreathe(p: Powers): { powers: Powers; breathed: boolean } {
  if (!hasPower(p, "iceBreath") || p.breathCooldownMs > 0) return { powers: p, breathed: false };
  return { powers: { ...p, breathCooldownMs: POWER.breathCooldownMs }, breathed: true };
}

/** The power the SPECIAL button does right now, or null (button hidden). */
export function specialPower(p: Powers): TimedPower | null {
  return specialPowerFromTimers(p.timers);
}

/** Same as specialPower, from just the timers (what the HUD sees). */
export function specialPowerFromTimers(timers: Record<TimedPower, number> | undefined): TimedPower | null {
  if (!timers) return null;
  // A timed one on top (a fire roar) goes first; the level-long one comes back after.
  let long: TimedPower | null = null;
  for (const k of TIMED_POWERS) {
    if (POWER_INFO[k].slot !== "special" || timers[k] <= 0) continue;
    if (!lastsWholeLevel(k)) return k;
    long = long ?? k;
  }
  return long;
}

export interface SpecialButtonFace {
  power: TimedPower;
  /** Texture key of the power's icon. */
  icon: string;
  label: string;
  color: number;
}

/** What the touch SPECIAL button shows right now, or null (hidden). */
export function specialButtonFace(timers: Record<TimedPower, number> | undefined): SpecialButtonFace | null {
  const power = specialPowerFromTimers(timers);
  const button = power ? POWER_INFO[power].button : undefined;
  return power && button ? { power, icon: `powerup-${power}`, label: button.label, color: button.color } : null;
}

/**
 * Whether a classic power picked up now lasts until a hit (preview). Fire over a held level-long
 * SPECIAL (jet pack, dig claws, ice breath) stays timed, so it can't hide that power until a hit.
 */
export function grantsUntilHit(p: Powers, kind: TimedPower, preview: boolean): boolean {
  return preview && !(kind === "fire" && holdsLevelLongSpecial(p));
}
