/**
 * botPacing.ts — how long the host waits between bot actions.
 *
 * Bots used to play a whole turn (or several) in one synchronous batch, so
 * humans only saw the end state: dice rolls were replaced before the modal
 * revealed them and builds appeared all at once. The host now applies one bot
 * action at a time and waits `botDelayAfterTransition()` before the next, so
 * every intermediate state is broadcast and the UI has time to show it.
 *
 * Even "fast" waits for the dice reveal and gives the turn banner a moment.
 */
import type { GameState } from "./types.js";

export const BOT_SPEEDS = ["fast", "normal", "slow"] as const;
export type BotSpeed = (typeof BOT_SPEEDS)[number];
export const DEFAULT_BOT_SPEED: BotSpeed = "normal";

export const BOT_SPEED_LABELS: Record<BotSpeed, string> = {
  fast: "Fast",
  normal: "Normal",
  slow: "Slow (watch every move)",
};

/** DiceRollModal: shake (900ms) + reveal pop (500ms) before the total shows. */
export const DICE_REVEAL_MS = 1400;
/** TurnTransitionOverlay display time. */
export const TURN_TRANSITION_MS = 2200;

interface SpeedProfile {
  /** After a roll: reveal + time to read the total and event die. */
  afterRoll: number;
  /** After the current player changes outside setup. */
  afterTurnChange: number;
  /** Any other move (build, trade, card, setup placement…). */
  afterMove: number;
}

const PROFILES: Record<BotSpeed, SpeedProfile> = {
  fast: { afterRoll: 2000, afterTurnChange: 1200, afterMove: 350 },
  normal: { afterRoll: 3200, afterTurnChange: 2400, afterMove: 900 },
  slow: { afterRoll: 4500, afterTurnChange: 3000, afterMove: 1700 },
};

export function isBotSpeed(value: unknown): value is BotSpeed {
  return (BOT_SPEEDS as readonly unknown[]).includes(value);
}

/**
 * Delay before the next bot action, given the state transition that just
 * happened (by a bot or a human).
 */
export function botDelayAfterTransition(
  prev: GameState,
  next: GameState,
  speed: BotSpeed,
): number {
  const p = PROFILES[speed];
  let delay = p.afterMove;

  const rolled =
    next.lastRoll !== null && next.lastRoll.id !== prev.lastRoll?.id;
  if (rolled) delay = Math.max(delay, p.afterRoll);

  const turnChanged =
    next.currentPlayerId !== prev.currentPlayerId &&
    !next.phase.startsWith("SETUP_");
  if (turnChanged) delay = Math.max(delay, p.afterTurnChange);

  return delay;
}

/**
 * The host answers for every bot in a trade at once (nextBotActors), so the
 * trade dialog reveals those answers a beat apart, the way people answer at a
 * table. Returns a cumulative delay (ms) per answer, random but increasing.
 */
export function tradeRevealDelays(
  count: number,
  random: () => number = Math.random,
): number[] {
  const delays: number[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    at += 200 + Math.floor(random() * 250);
    delays.push(at);
  }
  return delays;
}
