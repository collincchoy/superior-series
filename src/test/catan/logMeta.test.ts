import { describe, it, expect } from "vitest";
import { buildGraph } from "../../lib/catan/board.js";
import { createInitialState, applyAction } from "../../lib/catan/game.js";
import { getProgressCardByName } from "../../lib/catan/constants.js";
import type { GameState, PlayerId, VertexId, HexId } from "../../lib/catan/types.js";

const graph = buildGraph();

function makePlayers(count = 3) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}` as PlayerId,
    name: `Player ${i + 1}`,
    color: ["#e74c3c", "#3498db", "#f39c12"][i]!,
    isBot: false,
  }));
}

function lastMeta(state: GameState) {
  return state.logMeta[state.logMeta.length - 1];
}

function withCity(state: GameState, pid: PlayerId): GameState {
  const vid = Object.keys(graph.vertices)[0] as VertexId;
  return {
    ...state,
    board: {
      ...state.board,
      vertices: {
        ...state.board.vertices,
        [vid]: { type: "city", playerId: pid, hasWall: false, metropolis: null },
      },
    },
  };
}

describe("logMeta", () => {
  it("starts empty alongside an empty log", () => {
    const s = createInitialState(makePlayers());
    expect(s.log).toEqual([]);
    expect(s.logMeta).toEqual([]);
  });

  it("tags a plain move as routine and stamps the acting player", () => {
    const s = { ...createInitialState(makePlayers()), phase: "ROBBER_MOVE" as const };
    const hid = Object.keys(s.board.hexes).find((h) => !s.board.hexes[h]!.hasRobber) as HexId;
    const next = applyAction(s, { type: "MOVE_ROBBER", pid: "p2", hid, stealFrom: null });
    expect(next.logMeta).toHaveLength(next.log.length);
    expect(lastMeta(next)).toEqual({ level: "routine", actor: "p2" });
  });

  it("marks the robber victim as `about` on a steal", () => {
    const s = { ...createInitialState(makePlayers()), phase: "ROBBER_MOVE" as const };
    const hid = Object.keys(s.board.hexes).find((h) => !s.board.hexes[h]!.hasRobber) as HexId;
    const next = applyAction(s, { type: "MOVE_ROBBER", pid: "p1", hid, stealFrom: "p2" });
    expect(lastMeta(next)).toMatchObject({ level: "routine", actor: "p1", about: ["p2"] });
  });

  it("marks another player's progress card play as notable", () => {
    const base = createInitialState(makePlayers());
    const s: GameState = {
      ...base,
      phase: "ACTION",
      currentPlayerId: "p1",
      players: {
        ...base.players,
        p1: { ...base.players.p1!, progressCards: [getProgressCardByName("Irrigation")] },
      },
    };
    const next = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "Irrigation" });
    const playedIdx = next.log.findIndex((l) => l.includes("played"));
    expect(playedIdx).toBeGreaterThanOrEqual(0);
    expect(next.logMeta[playedIdx]).toMatchObject({ level: "notable", actor: "p1" });
  });

  it("marks a barbarian attack and pillage as alerts about the victim", () => {
    let s = withCity(createInitialState(makePlayers()), "p2");
    s = { ...s, phase: "ROLL_DICE", currentPlayerId: "p1", barbarian: { position: 6, robberActive: false } };
    const rolled = applyAction(s, { type: "ROLL_DICE", pid: "p1", result: [2, 3, "ship"] });
    const committed =
      rolled.phase === "RESOLVE_BARBARIANS"
        ? applyAction(rolled, { type: "EXECUTE_BARBARIAN_ATTACK", pid: "p1" })
        : rolled;

    const attackIdx = committed.log.findIndex((l) => l.startsWith("Barbarians attack!"));
    expect(committed.logMeta[attackIdx]?.level).toBe("alert");

    const pillageIdx = committed.log.findIndex((l) => l.includes("was pillaged"));
    expect(pillageIdx).toBeGreaterThanOrEqual(0);
    expect(committed.logMeta[pillageIdx]).toMatchObject({ level: "alert", about: ["p2"] });
  });

  it("marks master-control lines as notable with no actor", () => {
    const s = createInitialState(makePlayers());
    const next = applyAction(s, { type: "ADMIN_SET_BARBARIAN_PROGRESS", position: 3 });
    expect(lastMeta(next)?.level).toBe("notable");
    expect(lastMeta(next)?.actor).toBeUndefined();

    const ended = applyAction(next, { type: "ADMIN_END_GAME", winner: null });
    expect(ended.logMeta).toHaveLength(ended.log.length);
    expect(lastMeta(ended)?.level).toBe("notable");
  });

  it("keeps logMeta aligned even if log was written directly", () => {
    const s = createInitialState(makePlayers());
    const drifted: GameState = { ...s, log: ["a", "b"], logMeta: [] };
    const vid = Object.keys(graph.vertices)[0] as VertexId;
    const next = applyAction(drifted, {
      type: "PLACE_BUILDING",
      pid: s.currentPlayerId,
      vid,
      building: "settlement",
    });
    expect(next.logMeta).toHaveLength(next.log.length);
    expect(next.logMeta[0]?.level).toBe("routine");
  });
});
