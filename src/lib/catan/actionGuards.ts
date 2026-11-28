/**
 * Host-side legality checks run by `applyAction` before reducing.
 *
 * Clients gate their buttons on their own (possibly stale) copy of the state,
 * so the host must re-check: on a laggy link a player can tap "+" several
 * times before the first result arrives, and every tap reaches the host.
 * Without these checks the reducer applied each one — paying nothing once
 * resources hit zero and ignoring level caps.
 *
 * Covers the main-phase actions that spend resources or move pieces; other
 * actions are validated inside their reducer cases.
 */
import type { GameAction, GameState } from "./types.js";
import type { CatanGraph } from "./board.js";
import {
  canBuildRoad,
  canBuildSettlement,
  canBuildCity,
  canBuildCityWall,
  canImproveCityInState,
  canRecruitKnight,
  canPromoteKnight,
  canActivateKnight,
  canMoveKnight,
  canDisplaceKnight,
} from "./rules.js";

/** Returns why `action` is illegal in `state`, or null if it's allowed. */
export function actionRejection(
  state: GameState,
  action: GameAction,
  graph: CatanGraph,
): string | null {
  const ruleCheck = mainPhaseRule(state, action, graph);
  if (ruleCheck === undefined) return null; // not a guarded action

  const { pid } = action as { pid: GameState["currentPlayerId"] };
  if (state.phase !== "ACTION") return "You can't do that right now.";
  if (state.currentPlayerId !== pid) return "It isn't your turn.";
  if (!state.players[pid]) return "Unknown player.";
  return ruleCheck ? null : "That move is no longer possible.";
}

/** undefined = not a guarded action; otherwise whether the rules allow it. */
function mainPhaseRule(
  state: GameState,
  action: GameAction,
  graph: CatanGraph,
): boolean | undefined {
  const player =
    "pid" in action ? state.players[action.pid] : undefined;
  const { board } = state;
  switch (action.type) {
    case "BUILD_ROAD":
      return !!player && canBuildRoad(board, graph, player, action.eid);
    case "BUILD_SETTLEMENT":
      return !!player && canBuildSettlement(board, graph, player, action.vid);
    case "BUILD_CITY":
      return !!player && canBuildCity(board, player, action.vid);
    case "BUILD_CITY_WALL":
      return !!player && canBuildCityWall(board, player, action.vid);
    case "IMPROVE_CITY":
      return canImproveCityInState(state, action.pid, action.track);
    case "RECRUIT_KNIGHT":
      return !!player && canRecruitKnight(board, graph, player, action.vid);
    case "PROMOTE_KNIGHT":
      return !!player && canPromoteKnight(board, player, action.vid);
    case "ACTIVATE_KNIGHT":
      return !!player && canActivateKnight(board, player, action.vid);
    case "MOVE_KNIGHT":
      return (
        !state.knightsActivatedThisTurn.includes(action.from) &&
        canMoveKnight(board, graph, action.pid, action.from, action.to)
      );
    case "DISPLACE_KNIGHT":
      return (
        !state.knightsActivatedThisTurn.includes(action.from) &&
        canDisplaceKnight(board, graph, action.pid, action.from, action.target)
      );
    default:
      return undefined;
  }
}
