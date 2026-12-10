/**
 * Pure helpers for the power HUD (preview only): pickup hint wording for
 * touch and keyboard, fixed badge slots, the tick/fizzle cue for a power
 * running out, and the motion of the glow on Arni (a few embers while fire
 * is on, a dust ring while pound is on). The scenes only draw what these say.
 */
import type { PowerUpKind } from "./level/legend.js";
import { POWER_INFO, TIMED_POWERS, lastsWholeLevel, type TimedPower } from "./powerups.js";

// Words for the controls, from the real bindings (input.ts KEYBOARD_BINDINGS) and the on-screen buttons (touch.ts).
const SPECIAL_KEY = "K";
const WHIP_KEYS = "J or X";
const SPECIAL_BTN = "SPECIAL";
const WHIP_BTN = "WHIP";

interface HintWords {
  name: string;
  touch: string;
  key: string;
}

const HINTS: Record<PowerUpKind, HintWords> = {
  heart: { name: "Extra Heart!", touch: "", key: "" },
  fire: { name: "Fire Roar!", touch: `Tap ${SPECIAL_BTN} to roar`, key: `Press ${SPECIAL_KEY} to roar` },
  // The slam itself is free in the preview (slam.ts): this power adds the shockwave.
  pound: { name: "Shockwave!", touch: "Slam ▼ in the air to stun minions", key: "Slam ↓ in the air to stun minions" },
  sword: { name: "Sword!", touch: `Tap ${WHIP_BTN} to swing it`, key: `${WHIP_KEYS} swings it` },
  wings: { name: "Wings!", touch: "Hold JUMP to glide", key: "Hold JUMP to glide" },
  claws: { name: "Claws!", touch: "Push into a wall to climb", key: "Push into a wall to climb" },
  jetpack: { name: "Jet Pack!", touch: `Hold ${SPECIAL_BTN} to fly`, key: `Hold ${SPECIAL_KEY} to fly` },
  dig: { name: "Dig Claws!", touch: `Tap ${SPECIAL_BTN} to dig`, key: `Press ${SPECIAL_KEY} to dig` },
  iceBreath: { name: "Ice Breath!", touch: `Tap ${SPECIAL_BTN} to freeze a minion`, key: `Press ${SPECIAL_KEY} to freeze a minion` },
  fins: { name: "Swim Fins!", touch: "Use the arrows to swim fast", key: "Use the arrows to swim fast" },
  baby: { name: "Baby Arni!", touch: "Tiny and floaty: fits mouse holes", key: "Tiny and floaty: fits mouse holes" },
  mega: { name: "Mega Arni!", touch: "Run into things to smash them", key: "Run into things to smash them" },
};

/** The pickup banner: the power's name, then how to use it with the controls the player really has. */
export function powerHint(kind: PowerUpKind, touch: boolean): string {
  const h = HINTS[kind];
  const how = touch ? h.touch : h.key;
  return how ? `${h.name}\n${how}` : h.name;
}

/**
 * Badge slot groups. The HUD packs active badges left in order, so these are
 * only used to tell which powers can never be held together: powers that can never be held together share a slot
 * (the three level-long SPECIAL powers; Baby and Mega).
 */
const SLOT_GROUPS: readonly (readonly TimedPower[])[] = [
  ["fire"],
  ["pound"],
  ["sword"],
  ["wings"],
  ["claws"],
  ["fins"],
  ["jetpack", "dig", "iceBreath"],
  ["baby", "mega"],
];
export const BADGE_SLOT_COUNT = SLOT_GROUPS.length;

export function badgeSlot(kind: TimedPower): number {
  for (let i = 0; i < SLOT_GROUPS.length; i++) if (SLOT_GROUPS[i].indexOf(kind) >= 0) return i;
  return 0;
}

/** Does a badge draw its time ring? Not for a classic power held until a hit (preview): nothing is counting down. Level-long ones keep their full ring. */
export function showsRing(kind: TimedPower, timeLeft: number): boolean {
  return !(timeLeft === Number.POSITIVE_INFINITY && !lastsWholeLevel(kind));
}

export type PowerCue = "tick" | "fizzle";

/**
 * Which cue to play this frame, from the timers last frame and now: a tick as
 * each of the last 3 seconds of a timed power begins, a fizzle when one runs
 * out by itself, or when a hit takes an until-hit one (not a game over, or a timed one a hit takes). Fizzle wins; one cue
 * a frame. Level-long powers never cue; Mega ticks but has its own end sound.
 */
export function powerCue(prev: Record<TimedPower, number>, now: Record<TimedPower, number>, dtMs: number): PowerCue | null {
  let tick = false;
  // A level-long SPECIAL picked up this frame replaces a held fire: that is not a hit taking it, so no fizzle (only for a held power in the SPECIAL slot, the one it replaces).
  let replaced = false;
  for (let i = 0; i < TIMED_POWERS.length; i++) {
    const k = TIMED_POWERS[i];
    if (lastsWholeLevel(k) && prev[k] <= 0 && now[k] > 0) replaced = true;
  }
  for (let i = 0; i < TIMED_POWERS.length; i++) {
    const k = TIMED_POWERS[i];
    if (lastsWholeLevel(k)) continue;
    const before = prev[k];
    const after = now[k];
    if (before <= 0) continue;
    // Held until a hit: no tick, and the hit that takes it away fizzles so the child notices.
    if (before === Number.POSITIVE_INFINITY) {
      if (after <= 0 && !(replaced && POWER_INFO[k].slot === "special")) return "fizzle";
      continue;
    }
    if (after <= 0) {
      if (k !== "mega" && before <= dtMs + 1) return "fizzle";
      continue;
    }
    if (after <= 3000 && Math.ceil(before / 1000) > Math.ceil(after / 1000)) tick = true;
  }
  return tick ? "tick" : null;
}

export interface EmberOut {
  /** Offset from Arni's feet. */
  x: number;
  y: number;
  alpha: number;
}

const EMBER_LIFE_MS = 1100;
const EMBER_RISE = 70;

/** Ember `i` of `count`: where it is `nowMs`, written into `out` (no allocation). Each starts at a different point in its life. */
export function emberAt(out: EmberOut, i: number, count: number, nowMs: number): void {
  const phase = (nowMs / EMBER_LIFE_MS + i / count) % 1;
  const lane = ((i * 37) % 7) / 6 - 0.5; // -0.5..0.5, a fixed lane per ember
  out.x = lane * 44 + Math.sin(phase * 6.28 + i) * 6;
  out.y = -20 - phase * EMBER_RISE;
  out.alpha = Math.max(0, Math.min(1, 1 - phase) * 0.9);
}

export interface RingOut {
  scale: number;
  alpha: number;
}

const RING_PERIOD_MS = 1400;

/** The dust ring under his feet: grows and fades, over and over. */
export function groundRingAt(out: RingOut, nowMs: number): void {
  const phase = (nowMs % RING_PERIOD_MS) / RING_PERIOD_MS;
  out.scale = 0.6 + phase * 0.6;
  out.alpha = (1 - phase) * 0.4;
}
