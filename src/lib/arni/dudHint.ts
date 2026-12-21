/**
 * The cannon fights' teaching prompts (Arni 2 preview only). Nothing hurts Captain Plantain until
 * one of his own cannonballs is whipped back at him, and that only stuns him: so "Whip it!" floats
 * over a dud (which doesn't fade while it's pointed out) until Arni has whipped a ball back once in
 * the fight, and "Now stomp him!" over the stunned Captain until a hit has landed. Sky Rex, who comes
 * later, only gets the first one, and only after a few duds went unused. The deciding is pure;
 * scenes/systems/DudHint.ts draws it.
 */
import type { BossId } from "./bossDef.js";

export const DUD_PROMPT = "Whip it! ⬇";
export const STOMP_PROMPT = "Now stomp him! ⬇";

/** His own line ("Me own cannonball?!") has the space over his head first (ms). */
export const STOMP_PROMPT_DELAY_MS = 1000;

export interface DudHintState {
  /** Duds that have come to rest in this fight. */
  landed: number;
  /** Arni has whipped a ball back at him. */
  whipped: boolean;
  /** Arni has landed a hit that cost him health. */
  hit: boolean;
}

export function newDudHint(): DudHintState {
  return { landed: 0, whipped: false, hit: false };
}

/** The prompt starts with this many duds landed; null for a boss without it. */
export function dudHintAfter(boss: BossId): number | null {
  return boss === "plantain" ? 1 : boss === "skyRex" ? 3 : null;
}

/** Point out a dud now (and keep it from fading)? */
export function promptDud(s: DudHintState, after: number): boolean {
  return !s.whipped && s.landed >= after;
}

/** Say to stomp him now, `ms` into his stun? */
export function promptStomp(s: DudHintState, boss: BossId, mode: string, ms: number): boolean {
  return boss === "plantain" && mode === "stunned" && !s.hit && ms >= STOMP_PROMPT_DELAY_MS;
}
