import { describe, expect, it } from "vitest";
import { createInitialState } from "../../lib/catan/game.js";
import { buildGraph } from "../../lib/catan/board.js";
import type { GameState, PlayerId, VertexId } from "../../lib/catan/types.js";
import {
  computePlayerCardDeltaEvents,
  getTerrainGlowHexesForPlayer,
} from "../../lib/catan/uiEffects.js";

const graph = buildGraph();

function makePlayers() {
  return [
    { id: "p1", name: "Player 1", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Player 2", color: "#3498db", isBot: false },
  ];
}

function placeSettlement(
  state: GameState,
  pid: PlayerId,
  vid: VertexId,
): GameState {
  return {
    ...state,
    board: {
      ...state.board,
      vertices: {
        ...state.board.vertices,
        [vid]: { type: "settlement", playerId: pid },
      },
    },
  };
}

describe("uiEffects", () => {
  it("computes resource gain/loss deltas per player", () => {
    const initial = createInitialState(makePlayers());
    const prev: GameState = {
      ...initial,
      players: {
        ...initial.players,
        p1: {
          ...initial.players.p1!,
          resources: {
            ...initial.players.p1!.resources,
            ore: 2,
          },
        },
      },
    };
    const next: GameState = {
      ...prev,
      players: {
        ...prev.players,
        p1: {
          ...prev.players.p1!,
          resources: {
            ...prev.players.p1!.resources,
            grain: prev.players.p1!.resources.grain + 2,
            ore: Math.max(0, prev.players.p1!.resources.ore - 1),
          },
        },
        p2: {
          ...prev.players.p2!,
          resources: {
            ...prev.players.p2!.resources,
            lumber: prev.players.p2!.resources.lumber + 1,
          },
        },
      },
    };

    const events = computePlayerCardDeltaEvents(prev, next);

    const p1 = events.find((e) => e.pid === "p1");
    const p2 = events.find((e) => e.pid === "p2");

    expect(p1).toBeTruthy();
    expect(p2).toBeTruthy();
    expect(p1?.tokens).toEqual(
      expect.arrayContaining([
        { kind: "grain", amount: 2 },
        { kind: "ore", amount: -1 },
      ]),
    );
    expect(p2?.tokens).toEqual(
      expect.arrayContaining([{ kind: "lumber", amount: 1 }]),
    );
  });

  it("includes progress card hand deltas", () => {
    const prev = createInitialState(makePlayers());
    const next: GameState = {
      ...prev,
      players: {
        ...prev.players,
        p1: {
          ...prev.players.p1!,
          progressCards: [
            ...prev.players.p1!.progressCards,
            { name: "Mining", track: "science", isVP: false },
          ],
        },
      },
    };

    const events = computePlayerCardDeltaEvents(prev, next);
    const p1 = events.find((e) => e.pid === "p1");

    expect(p1).toBeTruthy();
    expect(p1?.tokens).toEqual(
      expect.arrayContaining([{ kind: "progress", amount: 1 }]),
    );
  });

  it("returns terrain-adjacent hex ids for a player", () => {
    const base = createInitialState(makePlayers());
    const targetHex = Object.values(base.board.hexes).find(
      (h) => h.terrain === "fields",
    );
    expect(targetHex).toBeTruthy();
    if (!targetHex) return;

    const vid = (graph.verticesOfHex[targetHex.id] ?? [])[0] as VertexId;
    expect(vid).toBeTruthy();
    if (!vid) return;

    const withBuilding = placeSettlement(base, "p1", vid);
    const glowHexes = getTerrainGlowHexesForPlayer(
      withBuilding,
      "p1",
      "fields",
    );

    expect(glowHexes).toContain(targetHex.id);
  });
});

describe("computeBoardChanges", () => {
  it("reports new/upgraded buildings, new roads, knight changes and robber moves", async () => {
    const { computeBoardChanges } = await import("../../lib/catan/uiEffects.js");
    const prev = createInitialState(makePlayers());
    const vid = Object.keys(graph.verticesOfEdge).length
      ? (graph.verticesOfEdge[Object.keys(graph.verticesOfEdge)[0]!]![0] as VertexId)
      : ("" as VertexId);
    const eid = Object.keys(graph.verticesOfEdge)[0]!;
    const hexIds = Object.keys(prev.board.hexes);
    const oldRobber = hexIds.find((h) => prev.board.hexes[h]!.hasRobber);
    const newRobber = hexIds.find((h) => !prev.board.hexes[h]!.hasRobber)!;

    const next: GameState = {
      ...prev,
      board: {
        ...prev.board,
        vertices: { ...prev.board.vertices, [vid]: { type: "settlement", playerId: "p2" } },
        edges: { ...prev.board.edges, [eid]: { playerId: "p2" } },
        knights: { ...prev.board.knights, [vid]: { playerId: "p2", strength: 1, active: false } },
        hexes: {
          ...prev.board.hexes,
          ...(oldRobber ? { [oldRobber]: { ...prev.board.hexes[oldRobber]!, hasRobber: false } } : {}),
          [newRobber]: { ...prev.board.hexes[newRobber]!, hasRobber: true },
        },
      },
    };

    const changes = computeBoardChanges(prev, next);
    expect(changes.vertices).toContain(vid);
    expect(changes.edges).toContain(eid);
    expect(changes.hexes).toEqual([newRobber]);
  });

  it("reports nothing when the board is unchanged", async () => {
    const { computeBoardChanges } = await import("../../lib/catan/uiEffects.js");
    const s = createInitialState(makePlayers());
    expect(computeBoardChanges(s, { ...s, version: s.version + 1 })).toEqual({
      vertices: [],
      edges: [],
      hexes: [],
    });
  });

  it("reports a knight activation/promotion on its vertex", async () => {
    const { computeBoardChanges } = await import("../../lib/catan/uiEffects.js");
    const s = createInitialState(makePlayers());
    const vid = graph.verticesOfEdge[Object.keys(graph.verticesOfEdge)[0]!]![0] as VertexId;
    const prev: GameState = {
      ...s,
      board: { ...s.board, knights: { ...s.board.knights, [vid]: { playerId: "p1", strength: 1, active: false } } },
    };
    const next: GameState = {
      ...prev,
      board: { ...prev.board, knights: { ...prev.board.knights, [vid]: { playerId: "p1", strength: 1, active: true } } },
    };
    expect(computeBoardChanges(prev, next).vertices).toEqual([vid]);
  });
});
