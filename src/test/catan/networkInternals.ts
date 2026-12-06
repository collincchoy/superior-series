import type { DataConnection } from "peerjs";
import type { CatanNetwork } from "../../lib/catan/network.js";
import type { GameState, PlayerId } from "../../lib/catan/types.js";
import type { PlayerColorId } from "../../lib/catan/playerColors.js";

/** Private CatanNetwork members that tests poke at directly. */
export interface CatanNetworkInternals {
  state: GameState | null;
  isHost: boolean;
  /** setTimeout's return type differs between DOM and Node typings. */
  botTurnTimer: unknown;
  connections: Map<PlayerId, DataConnection>;
  connToPid: WeakMap<DataConnection, PlayerId>;
  pendingJoins: Array<{ conn: unknown }>;
  signalingAttempt: number;
  lobbyColor: PlayerColorId | undefined;
  runBotTurns(): void;
}

/** Typed view over a CatanNetwork's private fields, for tests only. */
export function internals(net: CatanNetwork): CatanNetworkInternals {
  return net as unknown as CatanNetworkInternals;
}
