import { describe, it, expect } from "vitest";
import { createInitialState, applyAction } from "../../lib/catan/game.js";
import { chooseBotAction } from "../../lib/catan/ai.js";
import { buildGraph } from "../../lib/catan/board.js";
import { actionRejection } from "../../lib/catan/actionGuards.js";
import type {
  GameAction,
  GameState,
  PlayerId,
  Resources,
  VertexId,
  EdgeId,
} from "../../lib/catan/types.js";

const graph = buildGraph();

const RICH: Resources = {
  brick: 20,
  lumber: 20,
  ore: 20,
  grain: 20,
  wool: 20,
  cloth: 20,
  coin: 20,
  paper: 20,
};

/** Finish setup with bots, then hand the first player the ACTION phase. */
function actionState(resources: Resources = RICH): GameState {
  let s = createInitialState([
    { id: "player1", name: "A", color: "#e74c3c", isBot: true },
    { id: "player2", name: "B", color: "#3498db", isBot: true },
    { id: "player3", name: "C", color: "#2ecc71", isBot: true },
  ]);
  let guard = 0;
  while (s.phase !== "ROLL_DICE" && guard++ < 100) {
    s = applyAction(s, chooseBotAction(s, s.currentPlayerId));
  }
  expect(s.phase).toBe("ROLL_DICE");
  const pid = s.currentPlayerId;
  return {
    ...s,
    phase: "ACTION",
    players: {
      ...s.players,
      [pid]: { ...s.players[pid]!, resources: { ...resources } },
    },
  };
}

function me(s: GameState): PlayerId {
  return s.currentPlayerId;
}
function other(s: GameState): PlayerId {
  return s.playerOrder.find((p) => p !== s.currentPlayerId)!;
}
function myVertex(s: GameState, type: "settlement" | "city"): VertexId {
  return Object.entries(s.board.vertices).find(
    ([, b]) => b?.playerId === me(s) && b.type === type,
  )![0] as VertexId;
}
function buildableEdge(s: GameState): EdgeId {
  const pid = me(s);
  for (const [eid, road] of Object.entries(s.board.edges)) {
    if (road !== null) continue;
    const [a, b] = graph.verticesOfEdge[eid as EdgeId] ?? [];
    const touches = [a, b].some(
      (v) =>
        v &&
        (s.board.vertices[v]?.playerId === pid ||
          (graph.edgesOfVertex[v] ?? []).some(
            (e) => s.board.edges[e]?.playerId === pid,
          )),
    );
    if (touches) return eid as EdgeId;
  }
  throw new Error("no buildable edge");
}

/** Mirror the host: check legality, then reduce. */
function hostApply(s: GameState, action: GameAction): GameState {
  const rejection = actionRejection(s, action, graph);
  if (rejection) throw new Error(rejection);
  return applyAction(s, action);
}

describe("host-side action guards", () => {
  it("rejects a replayed IMPROVE_CITY the player can no longer afford", () => {
    // Exactly enough cloth for level 1 (1) + level 2 (2).
    let s = actionState({ ...RICH, cloth: 3 });
    const action = { type: "IMPROVE_CITY", pid: me(s), track: "trade" } as const;
    s = hostApply(s, action);
    s = hostApply(s, action);
    expect(s.players[me(s)]!.improvements.trade).toBe(2);
    expect(s.players[me(s)]!.resources.cloth).toBe(0);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("never improves a track past level 5", () => {
    let s = actionState({ ...RICH, cloth: 100 });
    const action = { type: "IMPROVE_CITY", pid: me(s), track: "trade" } as const;
    for (let i = 0; i < 5; i++) s = hostApply(s, action);
    expect(s.players[me(s)]!.improvements.trade).toBe(5);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("rejects build actions out of turn or outside the ACTION phase", () => {
    const s = actionState();
    expect(() =>
      hostApply(s, { type: "IMPROVE_CITY", pid: other(s), track: "trade" }),
    ).toThrow();
    expect(() =>
      hostApply(
        { ...s, phase: "ROLL_DICE" },
        { type: "IMPROVE_CITY", pid: me(s), track: "trade" },
      ),
    ).toThrow();
  });

  it("rejects a replayed BUILD_ROAD on the same edge", () => {
    let s = actionState();
    const action = { type: "BUILD_ROAD", pid: me(s), eid: buildableEdge(s) } as const;
    s = hostApply(s, action);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("rejects a replayed BUILD_CITY on the same vertex", () => {
    let s = actionState();
    const action = { type: "BUILD_CITY", pid: me(s), vid: myVertex(s, "settlement") } as const;
    s = hostApply(s, action);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("rejects a replayed BUILD_CITY_WALL on the same city", () => {
    let s = actionState();
    const action = { type: "BUILD_CITY_WALL", pid: me(s), vid: myVertex(s, "city") } as const;
    s = hostApply(s, action);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("rejects activating an already-active knight", () => {
    let s = actionState();
    const pid = me(s);
    const vid = (graph.adjacentVertices[myVertex(s, "city")] ?? []).find(
      (v) => s.board.vertices[v] === null && s.board.knights[v] === null,
    )!;
    s = {
      ...s,
      board: {
        ...s.board,
        knights: { ...s.board.knights, [vid]: { playerId: pid, strength: 1, active: false } },
      },
    };
    const action = { type: "ACTIVATE_KNIGHT", pid, vid } as const;
    s = hostApply(s, action);
    expect(() => hostApply(s, action)).toThrow();
  });

  it("allows a legal action and ignores unguarded action types", () => {
    const s = actionState();
    expect(
      actionRejection(s, { type: "IMPROVE_CITY", pid: me(s), track: "trade" }, graph),
    ).toBeNull();
    expect(actionRejection(s, { type: "END_TURN", pid: me(s) }, graph)).toBeNull();
  });

  it("does not leave resources below zero on any rejected build", () => {
    const s = actionState({ ...RICH, brick: 0, lumber: 0 });
    expect(() =>
      hostApply(s, { type: "BUILD_ROAD", pid: me(s), eid: buildableEdge(s) }),
    ).toThrow();
  });
});
