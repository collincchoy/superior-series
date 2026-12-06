import { describe, expect, it, vi } from "vitest";
import { internals } from "./networkInternals.js";
import { createInitialState } from "../../lib/catan/game.js";
import { buildGraph } from "../../lib/catan/board.js";
import {
  CatanNetwork,
  classifyPeerJoinError,
  createJoinTimeoutFailure,
  isJoinFailureError,
} from "../../lib/catan/network.js";
import type { BoardState, GameState } from "../../lib/catan/types.js";
import type { DataConnection } from "peerjs";

const graph = buildGraph();

function makeStateWithPendingBotDiscard(): GameState {
  const state = createInitialState([
    { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Bot 2", color: "#3498db", isBot: true },
  ]);

  return {
    ...state,
    phase: "DISCARD",
    currentPlayerId: "p1",
    players: {
      ...state.players,
      p2: {
        ...state.players["p2"]!,
        resources: {
          brick: 10,
          lumber: 0,
          ore: 0,
          grain: 0,
          wool: 0,
          cloth: 0,
          coin: 0,
          paper: 0,
        },
      },
    },
    pendingDiscard: { remaining: { p2: 5 } },
  };
}

function makeStateWithPendingBotProgressDraw(): GameState {
  const state = createInitialState([
    { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Bot 2", color: "#3498db", isBot: true },
  ]);

  return {
    ...state,
    phase: "RESOLVE_PROGRESS_DRAW",
    currentPlayerId: "p1",
    pendingProgressDraw: { remaining: ["p2"], track: "science" },
  };
}

function makeStateWithPendingBotDisplacedMove(): GameState {
  const state = createInitialState([
    { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Bot 2", color: "#3498db", isBot: true },
  ]);
  const edgeId = Object.keys(graph.edges)[0]!;
  const [from] = graph.verticesOfEdge[edgeId]!;

  return {
    ...state,
    phase: "KNIGHT_DISPLACE_RESPONSE",
    currentPlayerId: "p1",
    board: {
      ...state.board,
      edges: { ...state.board.edges, [edgeId]: { playerId: "p2" } },
      knights: {
        ...state.board.knights,
        [from]: { playerId: "p1", strength: 2, active: false },
      },
    },
    pendingDisplace: {
      displacerPlayerId: "p1",
      displacedPlayerId: "p2",
      displacedKnightVertex: from,
      displacedKnightStrength: 1,
    },
  };
}

describe("CatanNetwork bot sub-phase handling", () => {
  it("auto-resolves pending bot discards even when a human is the current player", () => {
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate,
      onError: vi.fn(),
    });

    internals(network).state = makeStateWithPendingBotDiscard();

    internals(network).runBotTurns();

    const state = network.currentState!;
    expect(state.pendingDiscard).toBeNull();
    expect(state.phase).toBe("ACTION");
    expect(state.players["p2"]!.resources.brick).toBe(5);
    expect(onStateUpdate).toHaveBeenCalled();
  });

  it("auto-resolves pending bot progress draws even when a human is the current player", () => {
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate,
      onError: vi.fn(),
    });

    internals(network).state = makeStateWithPendingBotProgressDraw();

    internals(network).runBotTurns();

    const state = network.currentState!;
    expect(state.pendingProgressDraw).toBeNull();
    expect(state.phase).toBe("ACTION");
    expect(state.players["p2"]!.progressCards).toHaveLength(1);
    expect(onStateUpdate).toHaveBeenCalled();
  });

  it("auto-resolves pending bot displaced moves even when a human is the current player", () => {
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate,
      onError: vi.fn(),
    });

    internals(network).state = makeStateWithPendingBotDisplacedMove();

    internals(network).runBotTurns();

    const state = network.currentState!;
    const edgeId = Object.keys(graph.edges)[0]!;
    const [from, to] = graph.verticesOfEdge[edgeId]!;
    expect(state.pendingDisplace).toBeNull();
    expect(state.phase).toBe("ACTION");
    expect(state.board.knights[from]?.playerId).toBe("p1");
    expect(state.board.knights[to]?.playerId).toBe("p2");
    expect(onStateUpdate).toHaveBeenCalled();
  });
});

describe("CatanNetwork bot trade answers", () => {
  it("answers for every bot target in one tick and broadcasts once", () => {
    const initial = createInitialState([
      { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
      { id: "p2", name: "Bot 2", color: "#3498db", isBot: true },
      { id: "p3", name: "Bot 3", color: "#f39c12", isBot: true },
    ]);
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({ onStateUpdate, onError: vi.fn() });
    internals(network).state = {
      ...initial,
      phase: "ACTION",
      currentPlayerId: "p1",
      pendingTradeOffer: {
        initiatorPid: "p1",
        targetPids: ["p2", "p3"],
        willingPids: [],
        declinedPids: [],
        offer: { brick: 1 },
        want: { ore: 1 },
      },
    } satisfies GameState;

    internals(network).runBotTurns();

    const offer = network.currentState!.pendingTradeOffer!;
    expect(offer.targetPids).toEqual([]);
    expect([...offer.willingPids, ...offer.declinedPids].sort()).toEqual(["p2", "p3"]);
    expect(onStateUpdate).toHaveBeenCalledTimes(1);
    network.destroy();
  });
});

describe("CatanNetwork destroy and deferred bot work", () => {
  it("does not run bot logic or emit state after destroy", () => {
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate,
      onError: vi.fn(),
    });

    internals(network).state = makeStateWithPendingBotDiscard();
    network.destroy();
    internals(network).runBotTurns();

    expect(onStateUpdate).not.toHaveBeenCalled();
  });

  it("clears a scheduled bot turn timer on destroy", () => {
    vi.useFakeTimers();
    const onStateUpdate = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate,
      onError: vi.fn(),
    });

    const pending = vi.fn();
    internals(network).botTurnTimer = setTimeout(pending, 0);
    network.destroy();
    vi.runAllTimers();
    expect(pending).not.toHaveBeenCalled();

    vi.useRealTimers();
  });
});

describe("CatanNetwork master control authority", () => {
  it("rejects admin actions from non-host clients", () => {
    const onError = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate: vi.fn(),
      onError,
    });

    internals(network).isHost = false;
    network.sendAction({ type: "ADMIN_UNDO_LAST" });

    expect(onError).toHaveBeenCalledWith("Master controls are host-only");
  });

  it("supports one-step undo for host master actions", () => {
    const network = new CatanNetwork({
      onStateUpdate: vi.fn(),
      onError: vi.fn(),
    });
    const state = createInitialState([
      { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
      { id: "p2", name: "Player 2", color: "#3498db", isBot: false },
    ]);
    const numbered = Object.values(state.board.hexes).filter(
      (h) => h.number !== null,
    );
    const a = numbered[0]!;
    const b = numbered[1]!;

    internals(network).isHost = true;
    internals(network).state = state;

    network.sendAction({
      type: "ADMIN_SWAP_NUMBER_TOKENS",
      hidA: a.id,
      hidB: b.id,
      reason: "test",
    });

    expect(network.currentState!.board.hexes[a.id]!.number).toBe(b.number);

    network.sendAction({ type: "ADMIN_UNDO_LAST" });

    expect(network.currentState!.board.hexes[a.id]!.number).toBe(a.number);
  });
});

describe("CatanNetwork connection diagnostics", () => {
  it("classifies PeerJS peer-unavailable errors as missing rooms", () => {
    const classified = classifyPeerJoinError({
      type: "peer-unavailable",
      message: "Could not connect to peer abc",
    });

    expect(classified.message).toBe("Room not found");
    expect(classified.hint).toContain("room code");
    expect(classified.errorType).toBe("peer-unavailable");
  });

  it("classifies PeerJS WebRTC errors as direct connection failures", () => {
    const classified = classifyPeerJoinError({
      type: "webrtc",
      message: "ICE negotiation failed",
    });

    expect(classified.message).toBe("WebRTC connection failed");
    expect(classified.hint).toContain("network");
    expect(classified.errorType).toBe("webrtc");
  });

  it("reuses the same user-facing message for peer-open timeout as for PeerJS network errors", () => {
    const timeoutFailure = createJoinTimeoutFailure("peer-open", {});
    const fromClassify = classifyPeerJoinError({
      type: "network",
      message: "e",
    });
    expect(timeoutFailure.message).toBe(fromClassify.message);
  });

  it("creates timeout failures with stage-specific diagnostics", () => {
    const failure = createJoinTimeoutFailure("host-state", {
      roomCode: "abc123",
      elapsedMs: 15001,
      peerId: "client-peer",
    });

    expect(failure.message).toBe("Host did not answer");
    expect(failure.stage).toBe("host-state");
    expect(failure.roomCode).toBe("abc123");
    expect(failure.peerId).toBe("client-peer");
    expect(failure.elapsedMs).toBe(15001);
    expect(failure.hint).toContain("host");
  });

  it("isJoinFailureError recognizes join failures from createJoinTimeoutFailure", () => {
    const f = createJoinTimeoutFailure("peer-open", {});
    expect(isJoinFailureError(f)).toBe(true);
    expect(isJoinFailureError(new Error("plain"))).toBe(false);
  });

  it("drops stale host-side client connections and emits disconnected status", () => {
    const onPlayerConnectionChange = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate: vi.fn(),
      onError: vi.fn(),
      onPlayerConnectionChange,
    });
    const state = createInitialState([
      { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
      { id: "p2", name: "Player 2", color: "#3498db", isBot: false },
    ]);

    const staleConn = {
      send: () => {
        throw new Error("stale");
      },
    } as unknown as DataConnection;

    internals(network).state = state;
    internals(network).connections.set("p2", staleConn);
    internals(network).connToPid.set(staleConn, "p2");

    network.broadcastState();

    expect(internals(network).connections.has("p2")).toBe(false);
    expect(onPlayerConnectionChange).toHaveBeenCalledWith(
      "p2",
      "disconnected",
      "Connection lost during sync",
    );
  });

  it("reports disconnected status if client sends action without host connection", () => {
    const onError = vi.fn();
    const onConnectionStatusChange = vi.fn();
    const network = new CatanNetwork({
      onStateUpdate: vi.fn(),
      onError,
      onConnectionStatusChange,
    });

    internals(network).isHost = false;

    network.sendAction({ type: "END_TURN", pid: "p1" });

    expect(onConnectionStatusChange).toHaveBeenCalledWith(
      "disconnected",
      "Not connected to host",
    );
    expect(onError).toHaveBeenCalledWith("Not connected to host");
  });
});

describe("CatanNetwork bot pacing", () => {
  function makeBotSetupState(): GameState {
    const state = createInitialState([
      { id: "p1", name: "Bot 1", color: "#e74c3c", isBot: true },
      { id: "p2", name: "Human", color: "#3498db", isBot: false },
    ]);
    return { ...state, currentPlayerId: "p1" };
  }

  it("applies one bot action per tick and emits every intermediate state", () => {
    vi.useFakeTimers();
    try {
      const onStateUpdate = vi.fn();
      const network = new CatanNetwork({ onStateUpdate, onError: vi.fn() });
      internals(network).isHost = true;
      internals(network).state = makeBotSetupState();
      const v0 = network.currentState!.version;

      internals(network).runBotTurns();
      expect(onStateUpdate).toHaveBeenCalledTimes(1);
      expect(network.currentState!.version).toBe(v0 + 1);
      expect(network.currentState!.phase).toBe("SETUP_R1_ROAD");

      // Nothing more happens until the pacing delay elapses.
      vi.advanceTimersByTime(50);
      expect(onStateUpdate).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(5000);
      expect(onStateUpdate).toHaveBeenCalledTimes(2);
      expect(network.currentState!.currentPlayerId).toBe("p2");
      network.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("paces faster on the fast setting than on slow", () => {
    vi.useFakeTimers();
    try {
      const timeToSecondAction = (speed: "fast" | "slow") => {
        const onStateUpdate = vi.fn();
        const network = new CatanNetwork({ onStateUpdate, onError: vi.fn() });
        internals(network).isHost = true;
        network.setBotSpeed(speed);
        internals(network).state = makeBotSetupState();
        internals(network).runBotTurns();
        let elapsed = 0;
        while (onStateUpdate.mock.calls.length < 2 && elapsed < 10_000) {
          vi.advanceTimersByTime(50);
          elapsed += 50;
        }
        network.destroy();
        return elapsed;
      };
      expect(timeToSecondAction("fast")).toBeLessThan(timeToSecondAction("slow"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not throw when a bot action is rejected by the reducer", () => {
    const onError = vi.fn();
    const network = new CatanNetwork({ onStateUpdate: vi.fn(), onError });
    internals(network).isHost = true;
    // A bot "current player" in a phase it cannot act in validly.
    internals(network).state = {
      ...makeBotSetupState(),
      board: null as unknown as BoardState,
    };
    expect(() => internals(network).runBotTurns()).not.toThrow();
    network.destroy();
  });
});
