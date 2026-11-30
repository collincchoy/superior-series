import { describe, expect, it } from "vitest";
import { createInitialState } from "../../lib/catan/game.js";
import type { GameState } from "../../lib/catan/types.js";
import {
  BOT_SPEEDS,
  tradeRevealDelays,
  DICE_REVEAL_MS,
  TURN_TRANSITION_MS,
  botDelayAfterTransition,
  isBotSpeed,
} from "../../lib/catan/botPacing.js";

function base(): GameState {
  const s = createInitialState([
    { id: "p1", name: "Human", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Bot 2", color: "#3498db", isBot: true },
  ]);
  return { ...s, phase: "ACTION", currentPlayerId: "p2" };
}

describe("botDelayAfterTransition", () => {
  it("waits until the dice are revealed (and a beat more) after a new roll, at every speed", () => {
    const prev = base();
    const next: GameState = {
      ...prev,
      version: prev.version + 1,
      lastRoll: { id: 7, playerId: "p2", dice: [3, 4, "ship"] },
    };
    for (const speed of BOT_SPEEDS) {
      expect(botDelayAfterTransition(prev, next, speed)).toBeGreaterThan(
        DICE_REVEAL_MS,
      );
    }
  });

  it("waits for the turn-transition banner when the current player changes (normal/slow)", () => {
    const prev = base();
    const next: GameState = {
      ...prev,
      version: prev.version + 1,
      currentPlayerId: "p1",
    };
    expect(botDelayAfterTransition(prev, next, "normal")).toBeGreaterThanOrEqual(
      TURN_TRANSITION_MS,
    );
    expect(botDelayAfterTransition(prev, next, "slow")).toBeGreaterThanOrEqual(
      TURN_TRANSITION_MS,
    );
    expect(botDelayAfterTransition(prev, next, "fast")).toBeGreaterThan(0);
  });

  it("does not use the turn-transition delay during setup (no banner is shown)", () => {
    const prev: GameState = { ...base(), phase: "SETUP_R1_ROAD" };
    const next: GameState = {
      ...prev,
      version: prev.version + 1,
      phase: "SETUP_R1_SETTLEMENT",
      currentPlayerId: "p1",
    };
    expect(botDelayAfterTransition(prev, next, "normal")).toBeLessThan(
      TURN_TRANSITION_MS,
    );
  });

  it("uses an ordinary pause for plain moves, ordered fast < normal < slow", () => {
    const prev = base();
    const next: GameState = { ...prev, version: prev.version + 1 };
    const fast = botDelayAfterTransition(prev, next, "fast");
    const normal = botDelayAfterTransition(prev, next, "normal");
    const slow = botDelayAfterTransition(prev, next, "slow");
    expect(fast).toBeGreaterThan(0);
    expect(fast).toBeLessThan(normal);
    expect(normal).toBeLessThan(slow);
  });

  it("is ordered by speed for rolls too", () => {
    const prev = base();
    const next: GameState = {
      ...prev,
      version: prev.version + 1,
      lastRoll: { id: 1, playerId: "p2", dice: [1, 1, "trade"] },
    };
    expect(botDelayAfterTransition(prev, next, "fast")).toBeLessThan(
      botDelayAfterTransition(prev, next, "normal"),
    );
    expect(botDelayAfterTransition(prev, next, "normal")).toBeLessThan(
      botDelayAfterTransition(prev, next, "slow"),
    );
  });
});

describe("isBotSpeed", () => {
  it("accepts known speeds only", () => {
    expect(isBotSpeed("fast")).toBe(true);
    expect(isBotSpeed("normal")).toBe(true);
    expect(isBotSpeed("slow")).toBe(true);
    expect(isBotSpeed("instant")).toBe(false);
    expect(isBotSpeed(undefined)).toBe(false);
  });
});

describe("tradeRevealDelays", () => {
  it("staggers answers a beat apart, in increasing order", () => {
    const delays = tradeRevealDelays(3, () => 0.5);
    expect(delays).toHaveLength(3);
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]!).toBeGreaterThan(delays[i - 1]!);
    }
  });

  it("keeps a full batch of bot answers short (under ~1.5s)", () => {
    const slowest = tradeRevealDelays(3, () => 0.999);
    expect(slowest.at(-1)!).toBeLessThanOrEqual(1500);
    expect(tradeRevealDelays(1, () => 0)[0]!).toBeGreaterThan(0);
  });

  it("is empty when nothing needs revealing", () => {
    expect(tradeRevealDelays(0)).toEqual([]);
  });
});
