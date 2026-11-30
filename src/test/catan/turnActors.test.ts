import { describe, expect, it } from "vitest";
import { createInitialState } from "../../lib/catan/game.js";
import { getActingPlayerIds, nextBotActor, nextBotActors } from "../../lib/catan/turnActors.js";

function makePlayers(count = 3, bots: number[] = []) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    color: ["#e74c3c", "#3498db", "#f39c12", "#2ecc71"][i]!,
    isBot: bots.includes(i + 1),
  }));
}

function tradeState(
  bots: number[],
  targetPids: string[],
  willingPids: string[] = [],
) {
  const initial = createInitialState(makePlayers(3, bots));
  return {
    ...initial,
    phase: "ACTION" as const,
    currentPlayerId: "p1",
    pendingTradeOffer: {
      initiatorPid: "p1",
      targetPids,
      willingPids,
      declinedPids: [],
      offer: { brick: 1 },
      want: { ore: 1 },
    },
  };
}

describe("turn actor resolution", () => {
  it("ignores pending trade offer targets outside ACTION phase", () => {
    const initial = createInitialState(makePlayers(3));
    const state = {
      ...initial,
      phase: "ROLL_DICE" as const,
      currentPlayerId: "p1",
      pendingTradeOffer: {
        initiatorPid: "p1",
        targetPids: ["p2"],
        willingPids: [],
        declinedPids: [],
        offer: { brick: 1 },
        want: { ore: 1 },
      },
    };

    expect(getActingPlayerIds(state)).toEqual(["p1"]);
  });

  it("redirects acting player to opponent during pendingTreasonOpponentRemoveKnight", () => {
    const initial = createInitialState(makePlayers(3));
    const state = {
      ...initial,
      phase: "ACTION" as const,
      currentPlayerId: "p1",
      pendingTreasonOpponentRemoveKnight: {
        initiatorPid: "p1",
        opponentPid: "p2",
      },
    };

    expect(getActingPlayerIds(state)).toEqual(["p2"]);
  });

  it("only exposes the current tied defender during barbarian tie choice", () => {
    const initial = createInitialState(makePlayers(3));
    const state = {
      ...initial,
      phase: "RESOLVE_BARBARIAN_TIE_DRAW" as const,
      pendingBarbarianTieDraw: {
        remaining: ["p2", "p3"],
      },
    };

    expect(getActingPlayerIds(state)).toEqual(["p2"]);
  });

  it("hands a trade back to the initiator once every target has responded", () => {
    expect(getActingPlayerIds(tradeState([], [], ["p2"]))).toEqual(["p1"]);
    expect(getActingPlayerIds(tradeState([], [], []))).toEqual(["p1"]);
  });

  it("waits on Commercial Harbor responders, not the player who played it", () => {
    const initial = createInitialState(makePlayers(3));
    const state = {
      ...initial,
      phase: "ACTION" as const,
      currentPlayerId: "p1",
      pendingCommercialHarbor: {
        initiatorPid: "p1",
        offeredResource: "brick" as const,
        remainingPids: ["p2", "p3"],
      },
    };
    expect(getActingPlayerIds(state)).toEqual(["p2", "p3"]);
  });
});

describe("nextBotActor", () => {
  it("does not let a bot initiator act while a human still owes a trade response", () => {
    // p1 (bot) offered to p2 (bot) and p3 (human); p2 already answered.
    const state = tradeState([1, 2], ["p3"], ["p2"]);
    expect(nextBotActor(state)).toBeNull();
  });

  it("runs a bot responder before anything else", () => {
    const state = tradeState([1, 2], ["p2", "p3"]);
    expect(nextBotActor(state)).toBe("p2");
  });

  it("lets the bot initiator resolve its trade once everyone has responded", () => {
    const state = tradeState([1, 2], [], ["p2"]);
    expect(nextBotActor(state)).toBe("p1");
  });

  it("lets bots answer a human's Commercial Harbor", () => {
    const initial = createInitialState(makePlayers(3, [2, 3]));
    const state = {
      ...initial,
      phase: "ACTION" as const,
      currentPlayerId: "p1",
      pendingCommercialHarbor: {
        initiatorPid: "p1",
        offeredResource: "brick" as const,
        remainingPids: ["p2", "p3"],
      },
    };
    expect(nextBotActor(state)).toBe("p2");
  });

  it("waits for a human's science bonus pick even when bots are queued with them", () => {
    const initial = createInitialState(makePlayers(3, [1, 3]));
    const state = {
      ...initial,
      phase: "SCIENCE_SELECT_RESOURCE" as const,
      currentPlayerId: "p1",
      pendingScienceBonus: { remaining: ["p2", "p3"] },
    };
    expect(getActingPlayerIds(state)).toEqual(["p2", "p3"]);
    expect(nextBotActor(state)).toBe("p3");
    const humanOnly = { ...state, pendingScienceBonus: { remaining: ["p2"] } };
    expect(nextBotActor(humanOnly)).toBeNull();
  });

  it("runs the current bot player on its normal turn", () => {
    const initial = createInitialState(makePlayers(3, [1]));
    const state = { ...initial, phase: "ACTION" as const, currentPlayerId: "p1" };
    expect(nextBotActor(state)).toBe("p1");
  });

  it("stays idle in break phases that wait on humans or the host", () => {
    const initial = createInitialState(makePlayers(3, [1]));
    const state = {
      ...initial,
      phase: "RESOLVE_BARBARIANS" as const,
      currentPlayerId: "p1",
    };
    expect(nextBotActor(state)).toBeNull();
  });
});

describe("nextBotActors (bots that move together in one host tick)", () => {
  it("returns every bot still answering a trade offer at once", () => {
    expect(nextBotActors(tradeState([2, 3], ["p2", "p3"]))).toEqual(["p2", "p3"]);
  });

  it("batches only the bots when a human is also answering", () => {
    expect(nextBotActors(tradeState([3], ["p2", "p3"]))).toEqual(["p3"]);
  });

  it("is empty while only humans still need to answer", () => {
    expect(nextBotActors(tradeState([1], ["p2"]))).toEqual([]);
  });

  it("falls back to the single next bot outside trade answers", () => {
    // Everyone answered: the bot initiator moves alone.
    expect(nextBotActors(tradeState([1, 2], [], ["p2"]))).toEqual(["p1"]);
  });
});
