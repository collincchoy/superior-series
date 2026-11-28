import { buildGraph } from "./board.js";
import type {
  GameState,
  PlayerId,
  Resources,
  TerrainType,
  HexId,
  ProgressCard,
  VertexId,
  EdgeId,
} from "./types.js";
import { RESOURCE_KEYS } from "./types.js";

export type CardDeltaKind = keyof Resources | "progress";

export interface CardDeltaToken {
  kind: CardDeltaKind;
  amount: number;
}

export interface PlayerCardDeltaEvent {
  pid: PlayerId;
  tokens: CardDeltaToken[];
}

const graph = buildGraph();

export function computePlayerCardDeltaEvents(
  prev: GameState,
  next: GameState,
): PlayerCardDeltaEvent[] {
  const events: PlayerCardDeltaEvent[] = [];

  for (const pid of next.playerOrder) {
    const prevPlayer = prev.players[pid];
    const nextPlayer = next.players[pid];
    if (!prevPlayer || !nextPlayer) continue;

    const tokens: CardDeltaToken[] = [];

    for (const key of RESOURCE_KEYS) {
      const delta =
        (nextPlayer.resources[key] ?? 0) - (prevPlayer.resources[key] ?? 0);
      if (delta !== 0) {
        tokens.push({ kind: key, amount: delta });
      }
    }

    const progressDelta = computeProgressHandDelta(
      prevPlayer.progressCards,
      nextPlayer.progressCards,
    );
    if (progressDelta !== 0) {
      tokens.push({ kind: "progress", amount: progressDelta });
    }

    if (tokens.length > 0) {
      events.push({ pid, tokens });
    }
  }

  return events;
}

function computeProgressHandDelta(
  prev: ProgressCard[],
  next: ProgressCard[],
): number {
  return next.length - prev.length;
}

export function getTerrainGlowHexesForPlayer(
  state: GameState,
  pid: PlayerId,
  terrain: TerrainType,
): HexId[] {
  const hexIds: HexId[] = [];

  for (const [hid, hex] of Object.entries(state.board.hexes)) {
    if (hex.terrain !== terrain) continue;

    const vertices = graph.verticesOfHex[hid] ?? [];
    const touchesPlayerBuilding = vertices.some(
      (vid) => state.board.vertices[vid]?.playerId === pid,
    );

    if (touchesPlayerBuilding) {
      hexIds.push(hid);
    }
  }

  return hexIds;
}

export function getProducingHexIds(
  state: GameState,
  production: number,
): HexId[] {
  return Object.entries(state.board.hexes)
    .filter(([, hex]) => {
      if (hex.number !== production) return false;
      if (hex.hasRobber) return false;
      if (hex.terrain === "desert") return false;
      return true;
    })
    .map(([hid]) => hid);
}

export interface BoardChanges {
  /** Vertices whose building or knight was placed, upgraded or (de)activated. */
  vertices: VertexId[];
  /** Edges that gained (or changed owner of) a road. */
  edges: EdgeId[];
  /** Hexes the robber moved onto. */
  hexes: HexId[];
}

function samePiece(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Where on the board something just happened, so the UI can briefly
 * highlight another player's move. Removals are ignored: a piece that moved
 * is highlighted where it landed.
 */
export function computeBoardChanges(
  prev: GameState,
  next: GameState,
): BoardChanges {
  const vertices = new Set<VertexId>();
  for (const [vid, b] of Object.entries(next.board.vertices)) {
    if (b && !samePiece(prev.board.vertices[vid], b)) vertices.add(vid);
  }
  for (const [vid, k] of Object.entries(next.board.knights)) {
    if (k && !samePiece(prev.board.knights[vid], k)) vertices.add(vid);
  }

  const edges: EdgeId[] = [];
  for (const [eid, r] of Object.entries(next.board.edges)) {
    if (r && !samePiece(prev.board.edges[eid], r)) edges.push(eid);
  }

  const hexes: HexId[] = [];
  for (const [hid, hex] of Object.entries(next.board.hexes)) {
    if (hex.hasRobber && !prev.board.hexes[hid]?.hasRobber) hexes.push(hid);
  }

  return { vertices: [...vertices], edges, hexes };
}
