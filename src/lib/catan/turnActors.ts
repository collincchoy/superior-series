import type { GameState, PlayerId, TurnPhase } from "./types.js";

export function getActingPlayerIds(state: GameState): PlayerId[] {
  switch (state.phase) {
    case "DISCARD":
      return Object.keys(state.pendingDiscard?.remaining ?? {}) as PlayerId[];

    case "DISCARD_PROGRESS":
      return Object.keys(
        state.pendingProgressDiscard?.remaining ?? {},
      ) as PlayerId[];

    case "RESOLVE_PROGRESS_DRAW":
      return [...(state.pendingProgressDraw?.remaining ?? [])];

    case "RESOLVE_BARBARIAN_TIE_DRAW": {
      const current = state.pendingBarbarianTieDraw?.remaining[0];
      return current ? [current] : [];
    }

    case "KNIGHT_DISPLACE_RESPONSE": {
      const displacedPid = state.pendingDisplace?.displacedPlayerId;
      return displacedPid ? [displacedPid] : [];
    }

    case "SCIENCE_SELECT_RESOURCE":
      return [...(state.pendingScienceBonus?.remaining ?? [])];

    case "RESOLVE_BARBARIANS":
      // Host-driven: the cinematic plays on every client, then the host alone
      // dispatches EXECUTE_BARBARIAN_ATTACK. No player "acts" in the meantime.
      return [];

    default:
      if (state.phase === "ACTION" && state.pendingTradeOffer) {
        const { targetPids, initiatorPid } = state.pendingTradeOffer;
        // Once everyone has answered, the initiator picks a partner or cancels.
        return targetPids.length > 0 ? targetPids : [initiatorPid];
      }
      if (state.phase === "ACTION" && state.pendingCommercialHarbor) {
        return [...state.pendingCommercialHarbor.remainingPids];
      }
      if (state.pendingTreasonOpponentRemoveKnight) {
        return [state.pendingTreasonOpponentRemoveKnight.opponentPid];
      }
      return [state.currentPlayerId];
  }
}

export function isPlayerActing(state: GameState, pid: PlayerId): boolean {
  return getActingPlayerIds(state).includes(pid);
}

/**
 * Phases where the bot loop stops for humans or the host, even when the
 * current player is a bot (bots listed as acting still get to move).
 */
export const BOT_BREAK_PHASES: readonly TurnPhase[] = [
  "RESOLVE_PROGRESS_DRAW",
  "DISCARD",
  "DISCARD_PROGRESS",
  "KNIGHT_DISPLACE_RESPONSE",
  // Cinematic is playing on all clients; host dispatches EXECUTE_BARBARIAN_ATTACK
  // from the overlay when done. Stop the bot loop until then.
  "RESOLVE_BARBARIANS",
];

/**
 * Host: which bot should make the next move, or null to wait for a human.
 * A bot on the acting list goes first. Otherwise the current player moves
 * only if it is a bot and the game is not waiting on someone else (a human
 * answering a trade, Commercial Harbor or Treason).
 */
export function nextBotActor(state: GameState): PlayerId | null {
  if (state.phase === "GAME_OVER") return null;
  const acting = getActingPlayerIds(state);
  const queuedBot = acting.find((pid) => state.players[pid]?.isBot);
  if (queuedBot) return queuedBot;
  if (BOT_BREAK_PHASES.includes(state.phase)) return null;
  const current = state.currentPlayerId;
  if (!state.players[current]?.isBot) return null;
  if (acting.length > 0 && !acting.includes(current)) return null;
  return current;
}

/**
 * Host: the bots to move in one tick. Bots answering a trade offer all answer
 * together, as people at a table would, instead of one pacing delay each.
 * Anything else is one bot at a time (see `nextBotActor`).
 */
export function nextBotActors(state: GameState): PlayerId[] {
  const offer = state.phase === "ACTION" ? state.pendingTradeOffer : null;
  if (offer && offer.targetPids.length > 0) {
    return offer.targetPids.filter((pid) => state.players[pid]?.isBot);
  }
  const pid = nextBotActor(state);
  return pid ? [pid] : [];
}
