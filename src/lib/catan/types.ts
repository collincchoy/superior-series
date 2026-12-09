// ─── Coordinates ──────────────────────────────────────────────────────────────

export interface HexCoord {
  q: number;
  r: number;
}

/** "q,r" */
export type HexId = string;

/**
 * Canonical vertex ID: "q,r:v" where (q,r) is the lexicographically smallest
 * hex that touches this vertex and v ∈ {0..5} is the local vertex index on
 * that hex (flat-top, 0 = top-right, clockwise).
 */
export type VertexId = string;

/**
 * Canonical edge ID: "q,r:e" where (q,r) is the lexicographically smallest
 * hex that touches this edge and e ∈ {0..5} is the local edge index (flat-top,
 * 0 = right edge, clockwise).
 */
export type EdgeId = string;

export type PlayerId = string;

// ─── Board Terrain & Resources ────────────────────────────────────────────────

export type TerrainType =
  | "hills"
  | "forest"
  | "mountains"
  | "fields"
  | "pasture"
  | "desert";

export type ResourceType = "brick" | "lumber" | "ore" | "grain" | "wool";
export type CommodityType = "cloth" | "coin" | "paper";
export type CardType = ResourceType | CommodityType;

export type ImprovementTrack = "science" | "trade" | "politics";

/** All resource + commodity amounts for a player */
export interface Resources {
  brick: number;
  lumber: number;
  ore: number;
  grain: number;
  wool: number;
  cloth: number;
  coin: number;
  paper: number;
}

/** Five basic resources (no commodities). */
export const BASIC_RESOURCE_KEYS = [
  "brick",
  "lumber",
  "ore",
  "grain",
  "wool",
] as const satisfies readonly ResourceType[];

/** Science / trade / politics commodities only. */
export const COMMODITY_KEYS = ["cloth", "coin", "paper"] as const satisfies readonly CommodityType[];

/** Full hand row order: basics then commodities. */
export const RESOURCE_KEYS = [
  ...BASIC_RESOURCE_KEYS,
  ...COMMODITY_KEYS,
] as const satisfies readonly (keyof Resources)[];

export function emptyResources(): Resources {
  return {
    brick: 0,
    lumber: 0,
    ore: 0,
    grain: 0,
    wool: 0,
    cloth: 0,
    coin: 0,
    paper: 0,
  };
}

/** Sum of all resource + commodity cards (works with partial bags). */
export function totalCards(r: Partial<Resources>): number {
  let n = 0;
  for (const k of RESOURCE_KEYS) {
    n += r[k] ?? 0;
  }
  return n;
}

export function totalResourceCards(r: Resources): number {
  return r.brick + r.lumber + r.ore + r.grain + r.wool;
}

// ─── Board Entities ────────────────────────────────────────────────────────────

export interface Hex {
  id: HexId;
  coord: HexCoord;
  terrain: TerrainType;
  /** null for desert */
  number: number | null;
  hasRobber: boolean;
}

export type HarborType = "generic" | ResourceType;

export interface Harbor {
  type: HarborType;
  /** The two coastal vertices that grant this harbor */
  vertices: [VertexId, VertexId];
}

// ─── Buildings & Pieces ───────────────────────────────────────────────────────

export interface Settlement {
  type: "settlement";
  playerId: PlayerId;
}

export interface City {
  type: "city";
  playerId: PlayerId;
  hasWall: boolean;
  /** Which metropolis track is placed here, if any */
  metropolis: ImprovementTrack | null;
}

export type Building = Settlement | City;

export type KnightStrength = 1 | 2 | 3;

export interface Knight {
  playerId: PlayerId;
  strength: KnightStrength;
  active: boolean;
}

export interface Road {
  playerId: PlayerId;
}

// ─── Progress Cards ───────────────────────────────────────────────────────────

export type ScienceCardName =
  | "Alchemy"
  | "Crane"
  | "Engineering"
  | "Invention"
  | "Irrigation"
  | "Medicine"
  | "Mining"
  | "RoadBuilding"
  | "Smithing"
  | "Printing";

export type TradeCardName =
  | "CommercialHarbor"
  | "GuildDues"
  | "Merchant"
  | "MerchantFleet"
  | "ResourceMonopoly"
  | "TradeMonopoly";

export type PoliticsCardName =
  | "Diplomacy"
  | "Encouragement"
  | "Espionage"
  | "Intrigue"
  | "Sabotage"
  | "Taxation"
  | "Treason"
  | "Wedding"
  | "Constitution";

export type ProgressCardName =
  | ScienceCardName
  | TradeCardName
  | PoliticsCardName;

export interface ProgressCard {
  name: ProgressCardName;
  track: ImprovementTrack;
  isVP: boolean;
}

// ─── Player ───────────────────────────────────────────────────────────────────

export interface PlayerImprovements {
  science: number; // 0–5
  trade: number;
  politics: number;
}

export interface PlayerSupply {
  /** Roads remaining in supply */
  roads: number;
  /** Settlements remaining in supply */
  settlements: number;
  /** Cities remaining in supply (includes cities on board) */
  cities: number;
  /** City walls remaining in supply */
  cityWalls: number;
  /** Knights remaining in supply by strength level */
  knights: { 1: number; 2: number; 3: number };
}

export interface Player {
  id: PlayerId;
  name: string;
  color: string;
  isBot: boolean;
  resources: Resources;
  /** Progress cards in hand (max 4; VP cards face-up don't count) */
  progressCards: ProgressCard[];
  /** VP tokens earned from defending against barbarians */
  vpTokens: number;
  improvements: PlayerImprovements;
  supply: PlayerSupply;
}

// ─── Board State ──────────────────────────────────────────────────────────────

export interface BoardState {
  hexes: Record<HexId, Hex>;
  vertices: Record<VertexId, Building | null>;
  edges: Record<EdgeId, Road | null>;
  knights: Record<VertexId, Knight | null>;
  harbors: Harbor[];
  /** Which hex the merchant is on (null = not placed) */
  merchantHex: HexId | null;
  merchantOwner: PlayerId | null;
}

// ─── Barbarian Track ──────────────────────────────────────────────────────────

export interface BarbarianTrack {
  /** 0 = start, 7 = attack */
  position: number;
  /** false until first barbarian attack resolves */
  robberActive: boolean;
}

// ─── Game State ───────────────────────────────────────────────────────────────

export type EventDieFace = "ship" | "science" | "trade" | "politics";

export interface LastRollSnapshot {
  id: number;
  playerId: PlayerId;
  dice: [number, number, EventDieFace];
}

export type TurnPhase =
  | "SETUP_R1_SETTLEMENT" // place settlement
  | "SETUP_R1_ROAD" // place road after settlement
  | "SETUP_R2_CITY" // place city (C&K: round 2 places a city)
  | "SETUP_R2_ROAD" // place road after city
  | "ROLL_DICE" // may play Alchemy before rolling
  | "RESOLVE_BARBARIANS" // host-driven barbarian attack resolution
  | "RESOLVE_BARBARIAN_TIE_DRAW" // tied defenders choose progress tracks one-by-one
  | "RESOLVE_PROGRESS_DRAW" // players draw from progress decks
  | "PRODUCTION" // collect resources / handle 7-roll discards
  | "DISCARD" // sub-phase: specific players must discard
  | "DISCARD_PROGRESS" // sub-phase: discard down to 4 non-VP progress cards
  | "ROBBER_MOVE" // current player places robber
  | "ACTION" // trade / build / knight actions
  | "KNIGHT_DISPLACE_RESPONSE" // displaced player must move their knight
  | "SCIENCE_SELECT_RESOURCE" // players with no production claim 1 free resource (science L3)
  | "GAME_OVER";

export interface PendingDisplace {
  displacerPlayerId: PlayerId;
  displacedPlayerId: PlayerId;
  displacedKnightVertex: VertexId;
  displacedKnightStrength: KnightStrength;
}

export interface PendingProgressDraw {
  /** Players still needing to draw, in order */
  remaining: PlayerId[];
  track: ImprovementTrack;
}

export interface PendingBarbarianTieDraw {
  /** Tied defenders still waiting to choose, in acting order */
  remaining: PlayerId[];
}

export interface PendingDiscard {
  /** Players still needing to discard, keyed by playerId, value = amount to discard */
  remaining: Record<PlayerId, number>;
}

/** After drawing progress cards, players with more than 4 non-VP cards must discard down */
export interface PendingProgressDiscard {
  remaining: Record<PlayerId, number>;
}

/** Production from the current roll is applied after progress discards finish (e.g. barbarian tie draws) */
export interface PendingRollResume {
  rollerPid: PlayerId;
  production: number;
}

export interface PendingFreeRoads {
  pid: PlayerId;
  remaining: 1 | 2;
}

export interface PendingKnightPromotions {
  pid: PlayerId;
  remaining: 1 | 2;
}

export interface PendingTreason {
  /** Player who played Treason and must now optionally place their own knight */
  pid: PlayerId;
  /** The removed knight's strength — limits the strength the placer can use */
  maxStrength: KnightStrength;
  /** The removed knight's active status — the placed knight inherits this */
  active: boolean;
}

export interface PendingTreasonOpponentRemoveKnight {
  /** Player who played Treason and is waiting for the opponent to remove a knight */
  initiatorPid: PlayerId;
  /** Player who must choose one of their knights to remove from the board */
  opponentPid: PlayerId;
}

export interface PendingEspionage {
  /** Player who played Espionage and must now take one of the target's cards */
  pid: PlayerId;
  /** Opponent chosen before their hand was revealed — locked in */
  targetPid: PlayerId;
}

export interface PendingCommercialHarbor {
  initiatorPid: PlayerId;
  offeredResource: ResourceType;
  /** Opponents who still need to respond */
  remainingPids: PlayerId[];
}

export interface PendingVpCardAnnouncement {
  pid: PlayerId;
  card: ProgressCard;
}

export interface PendingScienceBonus {
  /**
   * Players with science ≥ 3 who got nothing from this roll and still owe a
   * free-resource pick, in turn order from the roller. Any order may resolve.
   */
  remaining: PlayerId[];
}

export interface PendingTradeOffer {
  initiatorPid: PlayerId;
  /** Players who have not yet responded */
  targetPids: PlayerId[];
  /** Players who accepted; initiator picks one via TRADE_CONFIRM to complete the trade */
  willingPids: PlayerId[];
  /** Players who declined, shown to the initiator alongside the accepts */
  declinedPids: PlayerId[];
  /** Resources the initiator gives to the accepting player */
  offer: Partial<Resources>;
  /** Resources the initiator wants from the accepting player */
  want: Partial<Resources>;
}

/**
 * Deterministic snapshot of a barbarian attack outcome.
 * Populated when the ship reaches the island; drives the client-side cinematic.
 * The actual state mutation (VP, pillage, knight deactivation, robber) is deferred
 * to EXECUTE_BARBARIAN_ATTACK so the UI can animate the reveal.
 */
export interface PendingBarbarian {
  /** Total barbarian strength = # cities on the board (including metropolises) */
  barbarianStrength: number;
  /** Sum of all active knight strengths */
  totalDefense: number;
  /** Contribution per player (active knight strength total) */
  defensePerPlayer: Record<PlayerId, number>;
  /** Outcome: defenders win outright, tied top defenders draw cards, or barbarians pillage */
  outcome: "defenders_win" | "tie_draw" | "barbarians_win";
  /** Single hero who earns a VP token (defenders_win with one top defender), else [] */
  vpWinners: PlayerId[];
  /** Tied top defenders who each draw a progress card (tie_draw), else [] */
  tiedDefenders: PlayerId[];
  /** Cities that will be pillaged (barbarians_win), in reveal order */
  citiesPillaged: VertexId[];
}

export type PendingStateField =
  | "pendingDisplace"
  | "pendingProgressDraw"
  | "pendingDiscard"
  | "pendingProgressDiscard"
  | "pendingRollResume"
  | "pendingFreeRoads"
  | "pendingKnightPromotions"
  | "pendingCommercialHarbor"
  | "pendingEspionage"
  | "pendingTreason"
  | "pendingTreasonOpponentRemoveKnight"
  | "pendingVpCardAnnouncement"
  | "pendingScienceBonus"
  | "pendingTradeOffer"
  | "pendingBarbarian"
  | "pendingBarbarianTieDraw";

export interface ProgressEffects {
  craneDiscountPlayerId: PlayerId | null;
  merchantFleet: {
    playerId: PlayerId;
    cardType: keyof Resources;
  } | null;
}

export interface GameState {
  /** Incremented on every mutation — helps detect stale renders */
  version: number;
  phase: TurnPhase;
  currentPlayerId: PlayerId;
  playerOrder: PlayerId[];
  players: Record<PlayerId, Player>;
  board: BoardState;
  barbarian: BarbarianTrack;
  decks: {
    science: ProgressCard[];
    trade: ProgressCard[];
    politics: ProgressCard[];
  };
  longestRoadOwner: PlayerId | null;
  longestRoadLength: number;
  /** Who permanently owns each metropolis (level 5) or temporarily (level 4) */
  metropolisOwner: Record<ImprovementTrack, PlayerId | null>;
  /** Last dice roll and the action that produced it */
  lastRoll: LastRollSnapshot | null;
  /** Setup: remaining players in current setup round order */
  setupQueue: PlayerId[];
  /** Setup: vertex where current player just placed their building (restricts road placement to adjacent edges) */
  setupLastPlacedVertex: VertexId | null;
  pendingDisplace: PendingDisplace | null;
  pendingProgressDraw: PendingProgressDraw | null;
  pendingDiscard: PendingDiscard | null;
  pendingProgressDiscard: PendingProgressDiscard | null;
  /** When set, `production` from this roller’s dice has not yet been resolved */
  pendingRollResume: PendingRollResume | null;
  pendingFreeRoads: PendingFreeRoads | null;
  pendingKnightPromotions: PendingKnightPromotions | null;
  pendingCommercialHarbor: PendingCommercialHarbor | null;
  /** Espionage: target chosen, hand revealed, player must now take a card */
  pendingEspionage: PendingEspionage | null;
  pendingTreason: PendingTreason | null;
  pendingTreasonOpponentRemoveKnight: PendingTreasonOpponentRemoveKnight | null;
  pendingVpCardAnnouncement: PendingVpCardAnnouncement | null;
  /** Populated while phase === "RESOLVE_BARBARIANS"; drives the attack cinematic */
  pendingBarbarian: PendingBarbarian | null;
  /** Populated while phase === "RESOLVE_BARBARIAN_TIE_DRAW" */
  pendingBarbarianTieDraw: PendingBarbarianTieDraw | null;
  /** Science level 3: players who got nothing on a non-7 roll choose a free resource */
  pendingScienceBonus: PendingScienceBonus | null;
  /** Active player-to-player trade offer waiting for the target to accept or reject */
  pendingTradeOffer: PendingTradeOffer | null;
  /** Knights activated during the current player's turn cannot take knight actions until next turn. */
  knightsActivatedThisTurn: VertexId[];
  progressEffects: ProgressEffects;
  winner: PlayerId | null;
  /** Game log entries */
  log: string[];
  /** Per-entry tags, same length as `log` (who caused it, who it affects, how much it matters). */
  logMeta: LogMeta[];
}

/**
 * How much a log line matters, so the mobile log preview only pops for things
 * the board doesn't already show.
 * - routine: builds, trades, rolls, your own actions
 * - notable: another player's progress card, metropolis / Longest Road, master controls
 * - alert: barbarian attacks and pillaging
 */
export type LogLevel = "routine" | "notable" | "alert";

export interface LogMeta {
  level: LogLevel;
  /** Player whose action produced the line (stamped by applyAction). */
  actor?: PlayerId;
  /** Players the line directly affects (robbed, pillaged, offered a trade). */
  about?: PlayerId[];
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export type GameAction =
  // Setup
  | {
      type: "PLACE_BUILDING";
      pid: PlayerId;
      vid: VertexId;
      building: "settlement" | "city";
    }
  | { type: "PLACE_ROAD"; pid: PlayerId; eid: EdgeId }
  // Roll
  | {
      type: "ROLL_DICE";
      pid: PlayerId;
      result?: [number, number, EventDieFace];
    }
  // Production / 7 handling
  | { type: "DISCARD"; pid: PlayerId; cards: Partial<Resources> }
  | { type: "DISCARD_PROGRESS"; pid: PlayerId; cards: ProgressCard[] }
  | {
      type: "MOVE_ROBBER";
      pid: PlayerId;
      hid: HexId;
      stealFrom: PlayerId | null;
    }
  // Building
  | { type: "BUILD_ROAD"; pid: PlayerId; eid: EdgeId }
  | { type: "BUILD_SETTLEMENT"; pid: PlayerId; vid: VertexId }
  | { type: "BUILD_CITY"; pid: PlayerId; vid: VertexId }
  | { type: "BUILD_CITY_WALL"; pid: PlayerId; vid: VertexId }
  | { type: "IMPROVE_CITY"; pid: PlayerId; track: ImprovementTrack }
  // Knights
  | { type: "RECRUIT_KNIGHT"; pid: PlayerId; vid: VertexId }
  | { type: "PROMOTE_KNIGHT"; pid: PlayerId; vid: VertexId }
  | { type: "ACTIVATE_KNIGHT"; pid: PlayerId; vid: VertexId }
  | { type: "MOVE_KNIGHT"; pid: PlayerId; from: VertexId; to: VertexId }
  | { type: "DISPLACE_KNIGHT"; pid: PlayerId; from: VertexId; target: VertexId }
  | {
      type: "DISPLACED_MOVE";
      pid: PlayerId;
      from: VertexId;
      to: VertexId | null;
    }
  | {
      type: "CHASE_ROBBER";
      pid: PlayerId;
      knight: VertexId;
      hid: HexId;
      stealFrom: PlayerId | null;
    }
  // Progress cards
  | {
      type: "PLAY_PROGRESS";
      pid: PlayerId;
      card: ProgressCardName;
      params?: unknown;
    }
  | { type: "DRAW_PROGRESS"; pid: PlayerId; track: ImprovementTrack }
  | {
      type: "CHOOSE_BARBARIAN_PROGRESS_TRACK";
      pid: PlayerId;
      track: ImprovementTrack;
    }
  // Progress card multi-step actions (PROGRESS_ prefix)
  | { type: "PROGRESS_PLACE_FREE_ROAD"; pid: PlayerId; eid: EdgeId }
  | { type: "PROGRESS_SKIP_FREE_ROADS"; pid: PlayerId }
  | { type: "PROGRESS_PROMOTE_FREE_KNIGHT"; pid: PlayerId; vid: VertexId }
  | { type: "PROGRESS_SKIP_FREE_PROMOTIONS"; pid: PlayerId }
  | { type: "PROGRESS_PLACE_TREASON_KNIGHT"; pid: PlayerId; vid: VertexId; strength: KnightStrength }
  | { type: "PROGRESS_SKIP_TREASON"; pid: PlayerId }
  | { type: "PROGRESS_TREASON_OPPONENT_REMOVE_KNIGHT"; pid: PlayerId; vid: VertexId }
  | { type: "ACKNOWLEDGE_VP_CARD"; pid: PlayerId }
  /** cardIndex counts only the target's non-VP progress cards */
  | { type: "PROGRESS_ESPIONAGE_STEAL"; pid: PlayerId; cardIndex: number }
  | {
      type: "PROGRESS_RESPOND_COMMERCIAL_HARBOR";
      pid: PlayerId;
      commodity?: CommodityType;
    }
  // Science level 3 no-production bonus
  | {
      type: "SELECT_SCIENCE_RESOURCE";
      pid: PlayerId;
      resource: keyof Resources;
    }
  // Trading
  | {
      type: "TRADE_BANK";
      pid: PlayerId;
      give: Partial<Resources>;
      get: Partial<Resources>;
    }
  | {
      type: "TRADE_OFFER";
      from: PlayerId;
      to: PlayerId[];
      offer: Partial<Resources>;
      want: Partial<Resources>;
    }
  | { type: "TRADE_ACCEPT"; from: PlayerId; to: PlayerId }
  | { type: "TRADE_REJECT"; from: PlayerId; to: PlayerId }
  | { type: "TRADE_CANCEL"; from: PlayerId; to: PlayerId }
  | { type: "TRADE_CONFIRM"; from: PlayerId; to: PlayerId }
  // Turn
  | { type: "END_TURN"; pid: PlayerId }
  // Barbarian attack commit (host-driven after cinematic plays out)
  | { type: "EXECUTE_BARBARIAN_ATTACK"; pid: PlayerId }
  // Host-only master controls
  | {
      type: "ADMIN_MOVE_ROAD";
      pid: PlayerId;
      fromEid: EdgeId;
      toEid: EdgeId;
      unsafe?: boolean;
      reason?: string;
    }
  | {
      type: "ADMIN_MOVE_BUILDING";
      pid: PlayerId;
      fromVid: VertexId;
      toVid: VertexId;
      unsafe?: boolean;
      reason?: string;
    }
  | {
      type: "ADMIN_MOVE_KNIGHT";
      pid: PlayerId;
      fromVid: VertexId;
      toVid: VertexId;
      unsafe?: boolean;
      reason?: string;
    }
  | {
      type: "ADMIN_SWAP_NUMBER_TOKENS";
      hidA: HexId;
      hidB: HexId;
      reason?: string;
    }
  | {
      type: "ADMIN_SWAP_HEXES";
      hidA: HexId;
      hidB: HexId;
      reason?: string;
    }
  | {
      type: "ADMIN_GRANT_PROGRESS_CARD";
      pid: PlayerId;
      track: ImprovementTrack;
      cardName?: ProgressCardName;
      reason?: string;
    }
  | {
      type: "ADMIN_GRANT_CARDS";
      pid: PlayerId;
      cards: Partial<Resources>;
      reason?: string;
    }
  | {
      type: "ADMIN_SET_PLAYER_BOT";
      pid: PlayerId;
      isBot: boolean;
      reason?: string;
    }
  | {
      type: "ADMIN_CLEAR_PENDING_STATE";
      fields: PendingStateField[];
      phase?: TurnPhase;
      reason?: string;
    }
  | {
      type: "ADMIN_SET_BARBARIAN_PROGRESS";
      position: number;
      reason?: string;
    }
  | {
      type: "ADMIN_END_GAME";
      winner: PlayerId | null;
      reason?: string;
    }
  | {
      type: "ADMIN_UNDO_LAST";
      reason?: string;
    };

export function isAdminAction(action: GameAction): boolean {
  return action.type.startsWith("ADMIN_");
}
