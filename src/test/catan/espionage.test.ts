import { describe, it, expect } from "vitest";
import { createInitialState, applyAction } from "../../lib/catan/game.js";
import { chooseBotAction } from "../../lib/catan/ai.js";
import { stealableProgressCountsByTrack } from "../../lib/catan/rules.js";
import type { GameState, ProgressCard } from "../../lib/catan/types.js";

const espionage: ProgressCard = { name: "Espionage", track: "politics", isVP: false };
const smithing: ProgressCard = { name: "Smithing", track: "politics", isVP: false };
const alchemy: ProgressCard = { name: "Alchemy", track: "science", isVP: false };
const merchant: ProgressCard = { name: "Merchant", track: "trade", isVP: false };
const printer: ProgressCard = { name: "Printing", track: "science", isVP: true };

function buildState(): GameState {
  const base = createInitialState(
    ["p1", "p2", "p3"].map((id, i) => ({
      id,
      name: `Player ${i + 1}`,
      color: ["#e74c3c", "#3498db", "#f39c12"][i]!,
      isBot: false,
    })),
  );
  return {
    ...base,
    phase: "ACTION",
    currentPlayerId: "p1",
    players: {
      ...base.players,
      p1: { ...base.players["p1"]!, progressCards: [espionage] },
      p2: { ...base.players["p2"]!, progressCards: [printer, alchemy, merchant] },
      p3: { ...base.players["p3"]!, progressCards: [smithing] },
    },
  };
}

function play(state: GameState, params: unknown): GameState {
  return applyAction(state, { type: "PLAY_PROGRESS", pid: "p1", card: "Espionage", params });
}

/** applyAction bumps `version` even on a no-op; compare everything else. */
function expectUnchanged(next: GameState, prev: GameState) {
  expect({ ...next, version: 0 }).toEqual({ ...prev, version: 0 });
}

describe("stealableProgressCountsByTrack", () => {
  it("counts non-VP progress cards per track", () => {
    expect(stealableProgressCountsByTrack([printer, alchemy, merchant, smithing, alchemy])).toEqual({
      science: 2,
      trade: 1,
      politics: 1,
    });
  });
});

describe("Espionage progress card", () => {
  it("playing it on a target locks that target in and steals nothing yet", () => {
    const next = play(buildState(), { targetPid: "p2" });
    expect(next.pendingEspionage).toEqual({ pid: "p1", targetPid: "p2" });
    expect(next.players["p1"]!.progressCards).toEqual([]);
    expect(next.players["p2"]!.progressCards).toHaveLength(3);
  });

  it("ignores a cardIndex passed with the play: the steal is a second step", () => {
    const next = play(buildState(), { targetPid: "p2", cardIndex: 0 });
    expect(next.pendingEspionage?.targetPid).toBe("p2");
    expect(next.players["p2"]!.progressCards).toHaveLength(3);
  });

  it("rejects a target with no stealable cards without spending the card", () => {
    const s = buildState();
    const state: GameState = {
      ...s,
      players: { ...s.players, p3: { ...s.players["p3"]!, progressCards: [printer] } },
    };
    const next = play(state, { targetPid: "p3" });
    expect(next.pendingEspionage).toBeNull();
    expect(next.players["p1"]!.progressCards).toEqual([espionage]);
  });

  it("rejects targeting yourself without spending the card", () => {
    const next = play(buildState(), { targetPid: "p1" });
    expect(next.pendingEspionage).toBeNull();
    expect(next.players["p1"]!.progressCards).toEqual([espionage]);
  });

  it("PROGRESS_ESPIONAGE_STEAL takes the chosen non-VP card from the locked target", () => {
    const pending = play(buildState(), { targetPid: "p2" });
    // Index counts only non-VP cards: [alchemy, merchant]
    const next = applyAction(pending, { type: "PROGRESS_ESPIONAGE_STEAL", pid: "p1", cardIndex: 1 });
    expect(next.pendingEspionage).toBeNull();
    expect(next.players["p1"]!.progressCards).toEqual([merchant]);
    expect(next.players["p2"]!.progressCards).toEqual([printer, alchemy]);
  });

  it("only the player who played it can steal", () => {
    const pending = play(buildState(), { targetPid: "p2" });
    const next = applyAction(pending, { type: "PROGRESS_ESPIONAGE_STEAL", pid: "p3", cardIndex: 0 });
    expectUnchanged(next, pending);
  });

  it("rejects an out-of-range card index and keeps the pending steal", () => {
    const pending = play(buildState(), { targetPid: "p2" });
    const next = applyAction(pending, { type: "PROGRESS_ESPIONAGE_STEAL", pid: "p1", cardIndex: 2 });
    expectUnchanged(next, pending);
  });

  it("can't end the turn or play another card before stealing", () => {
    const s = buildState();
    const withTwo: GameState = {
      ...s,
      players: { ...s.players, p1: { ...s.players["p1"]!, progressCards: [espionage, espionage] } },
    };
    const pending = play(withTwo, { targetPid: "p2" });
    expectUnchanged(applyAction(pending, { type: "END_TURN", pid: "p1" }), pending);
    expectUnchanged(play(pending, { targetPid: "p3" }), pending);
  });

  it("a bot finishes the steal it started", () => {
    const pending = play(buildState(), { targetPid: "p2" });
    const action = chooseBotAction(pending, "p1");
    expect(action.type).toBe("PROGRESS_ESPIONAGE_STEAL");
    const next = applyAction(pending, action);
    expect(next.pendingEspionage).toBeNull();
    expect(next.players["p1"]!.progressCards).toHaveLength(1);
  });
});
