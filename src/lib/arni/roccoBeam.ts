/**
 * Rocco's roar beam (Arni 2 Milestone 7, preview only): the pure half of his
 * buddy ability. With Rocco as the buddy, SPECIAL makes his three tummy lights
 * come on one at a time, then flash together, then he roars and fires a wide
 * beam across the screen that beats every minion in its path (never a boss).
 * Preview, Milestone 7.6: after the beam he needs ROCCO_COOLDOWN_MS to recharge
 * (shown on the SPECIAL button). Minions the beam beats count for All baddies,
 * like any other kill (the foe count is read from who is defeated, not how).
 * The timings and the mouth spot are data in `ROCCO_BEAM` (babies.ts), so the
 * game and the Baby Lab play the same sequence. The scene is a thin adapter
 * (scenes/systems/RoccoBeam.ts).
 * Design: docs/arni-babies.md, "Rocco's roar beam".
 */
import { ROCCO_BEAM } from "./babies.js";
import type { Rect } from "./combat.js";
import { specialButtonFace, specialPowerFromTimers, type SpecialButtonFace, type TimedPower } from "./powerups.js";

const LIGHTS = ROCCO_BEAM.lights.length;
const LIGHTS_END = LIGHTS * ROCCO_BEAM.lightBeatMs;
const FLASH_END = LIGHTS_END + ROCCO_BEAM.flashMs;
const ROAR_END = FLASH_END + ROCCO_BEAM.roarMs;

/** The whole sequence, from the press to the beam's last frame. */
export const ROCCO_TOTAL_MS = ROAR_END + ROCCO_BEAM.beamMs;

export type RoarPhase = "lights" | "flash" | "roar" | "beam" | "done";

export interface RoarFrame {
  phase: RoarPhase;
  /** Tummy lights on (0..3). */
  lightsOn: number;
  /** The beam is firing and hurts minions. */
  beam: boolean;
}

/** What the sequence looks like `t` ms after the press. */
export function roarAt(t: number): RoarFrame {
  if (t >= ROCCO_TOTAL_MS) return { phase: "done", lightsOn: LIGHTS, beam: false };
  if (t >= ROAR_END) return { phase: "beam", lightsOn: LIGHTS, beam: true };
  if (t >= FLASH_END) return { phase: "roar", lightsOn: LIGHTS, beam: false };
  if (t >= LIGHTS_END) return { phase: "flash", lightsOn: LIGHTS, beam: false };
  return { phase: "lights", lightsOn: Math.min(LIGHTS, 1 + Math.floor(t / ROCCO_BEAM.lightBeatMs)), beam: false };
}

export type RoarEvent = "light1" | "light2" | "light3" | "flash" | "roar" | "beam" | "done";

/** When each named moment happens (ms after the press), in order. */
const MOMENTS: readonly { at: number; event: RoarEvent }[] = [
  ...ROCCO_BEAM.lights.map((_, i) => ({ at: i * ROCCO_BEAM.lightBeatMs, event: `light${i + 1}` as RoarEvent })),
  { at: LIGHTS_END, event: "flash" },
  { at: FLASH_END, event: "roar" },
  { at: ROAR_END, event: "beam" },
  { at: ROCCO_TOTAL_MS, event: "done" },
];

/**
 * The moments passed going from `prev` to `now` (ms after the press; `prev`
 * is -1 on the first frame, so the first light counts), each reported once and
 * in order even over a long frame. `done`: the sequence is over.
 */
export function roarStep(prev: number, now: number): { events: RoarEvent[]; done: boolean } {
  const events: RoarEvent[] = [];
  for (const m of MOMENTS) if (m.at > prev && m.at <= now) events.push(m.event);
  return { events, done: now >= ROCCO_TOTAL_MS };
}

/** How tall the beam is either side of the mouth (px): wide and bright, and it catches a minion on the floor. */
export const BEAM_HALF_HEIGHT = 36;

/** Rocco's sprite is 64 px in the game (BUDDY_SIZE), the same as the 64×64 art the mouth spot is measured in. */
const SPRITE = 64;

/**
 * Where the beam leaves his mouth in the world. `feet`: the sprite's bottom
 * centre (origin 0.5, 1); `facing`: 1 right (the art's way), -1 mirrored;
 * `goat`: goat mode's art, whose muzzle is somewhere else.
 */
export function roarMouth(feet: { x: number; y: number }, facing: 1 | -1, goat = false): { x: number; y: number } {
  const [mx, my] = goat ? ROCCO_BEAM.beamFromGoat : ROCCO_BEAM.beamFrom;
  const x = facing === 1 ? feet.x - SPRITE / 2 + mx : feet.x + SPRITE / 2 - mx;
  return { x, y: feet.y - SPRITE + my };
}

/** The beam's reach: from the mouth to the edge of the view, the way he faces. */
export function beamRect(mouth: { x: number; y: number }, facing: 1 | -1, view: { left: number; right: number }): Rect {
  const left = facing === 1 ? mouth.x : Math.min(mouth.x, view.left);
  const right = facing === 1 ? Math.max(mouth.x, view.right) : mouth.x;
  return { left, right, top: mouth.y - BEAM_HALF_HEIGHT, bottom: mouth.y + BEAM_HALF_HEIGHT };
}

/**
 * May SPECIAL start a roar? Only with Rocco as the buddy (the "roar" perk),
 * when one isn't already running, and when no timed power-up that uses SPECIAL
 * is on. A timed power-up takes priority and so does a level-long one (dig,
 * ice breath, jetpack): while either is active the beam stays blocked, and it
 * comes back when the timed one runs out (a level-long one lasts the level).
 */
export function canRoar(perk: string | null, specialPower: TimedPower | null, running: boolean, cooldownMs = 0): boolean {
  return perk === "roar" && !running && specialPower === null && cooldownMs <= 0;
}

/** After a roar he needs this long to recharge (starts when the beam ends; tuned in Milestone 9). */
export const ROCCO_COOLDOWN_MS = 1000;

/** One frame of the cooldown running down; never below 0. */
export function tickCooldown(cooldownMs: number, dtMs: number): number {
  return cooldownMs > 0 ? Math.max(0, cooldownMs - dtMs) : 0;
}

/** Whole seconds left, rounded up (1 at the shortest; 0 when charged). */
export function cooldownSeconds(cooldownMs: number): number {
  return cooldownMs > 0 ? Math.ceil(cooldownMs / 1000) : 0;
}

/** The SPECIAL button while Rocco recharges: his picture, dimmed, with the seconds left. */
export function roccoCooldownFace(cooldownMs: number): SpecialButtonFace & { icon: "baby-rocco" } {
  return { ...ROCCO_BUTTON_FACE, label: `${cooldownSeconds(cooldownMs)}s`, color: ROCCO_COOLDOWN_COLOR };
}

/** The cooling button's colour: a dull grey-blue, so it reads as "not yet". */
const ROCCO_COOLDOWN_COLOR = 0x6b7a8f;

/** The touch SPECIAL button while Rocco's beam is charged. */
export const ROCCO_BUTTON_FACE: SpecialButtonFace & { icon: "baby-rocco" } = { power: "fire", icon: "baby-rocco", label: "ROAR", color: 0x7df9ff };

/**
 * What the touch SPECIAL button shows: a timed power-up's face first, else
 * Rocco's when the beam is ready, else his dimmed face with the seconds left
 * while he recharges, else nothing (the button stays hidden).
 */
export function specialFaceWithRocco(timers: Record<TimedPower, number> | undefined, roccoReady: boolean, cooldownMs = 0): SpecialButtonFace | null {
  const face = specialButtonFace(timers);
  if (face) return face;
  if (specialPowerFromTimers(timers) !== null) return null;
  if (roccoReady) return ROCCO_BUTTON_FACE;
  return cooldownMs > 0 ? roccoCooldownFace(cooldownMs) : null;
}
