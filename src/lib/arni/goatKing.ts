/**
 * The Goat King, Goat Keep's boss (Arni 2 preview only): a giant crowned
 * goat on a mountain throne who fights with the other goats' moves.
 * Design: docs/arni-keep-levels.md, "The Goat King fight".
 *
 *  Phase 1  The Charge: paws (a ram's tell, bigger) and charges the length
 *           of the arena. A wall, or a fainted goat in his path, leaves him
 *           dizzy. He stamps and 2 fainters drop in from the throne at the
 *           start and after each hit.
 *  Phase 2  The Scream: back on his dais he screams (big rings that shove,
 *           never hurt, and faint every goat in the arena), calls a kid herd
 *           between screams, and is out of breath after every second scream.
 *  Phase 3  The King's Rage: charge, scream and herd in a shuffled order with
 *           shorter tells; his fainters line up in a row across the floor.
 *
 * Two crown hits a phase, 6 in all. He's hurt only by a stomp on his crown
 * while he's dizzy or out of breath (whips, fire and pounds bounce off), and
 * only his charge hurts to touch. There are always at least 2 fainters about
 * (he resummons), never more than 6, and never more than 6 kids.
 *
 * Pure, like every BossDef: the arena runtime (scenes/systems/Boss.ts) feeds
 * it senses and turns its actions into goats, rings and barges.
 */
import type { Arena } from "./arena.js";
import type { BossAction, BossDef, HitHow, SummonSpot } from "./bossDef.js";
import { TILE_SIZE as T } from "./constants.js";
import { KEEP_ART } from "./keepArt.js";
import { isSolidTile } from "./level/collision.js";
import { TILE_PROPS } from "./level/legend.js";
import type { Level } from "./level/parseLevel.js";

/** Fixed facts about the King and his arena. */
export const KING = {
  /** His body. About 3.6 tiles to the top of the hitbox: a normal jump (185 px) falls short; a fainted goat's back (+56) or a charged jump reaches. */
  width: 136,
  height: 232,
  /** His 192 px art drawn to fit that body. */
  artScale: 1.2,
  /** His throne stands this far right of where he sits (keep-goat-throne, 240 wide: x 92–96, against the arena wall). */
  throneDx: 190,
  hitsPerPhase: 2,
  /** He keeps at least this many fainting goats in the arena, and calls no more past the cap. */
  fainterMin: 2,
  fainterCap: 6,
  /** Kids standing at once, at most. */
  kidCap: 6,
} as const;

export interface KingConfig {
  throneTauntMs: number;
  riseMs: number;
  stampMs: number;
  pawMs: number;
  chargeSpeed: number;
  chargeMaxMs: number;
  dizzyMs: number;
  hurtMs: number;
  hopSpeed: number;
  hopVelocity: number;
  walkSpeed: number;
  screamWindupMs: number;
  screamMs: number;
  herdGapMs: number;
  breathMs: number;
  herdSize: number;
  /** A scream shoves this many times as hard as a Screamer's, out to this many tiles. */
  screamPower: number;
  screamReachTiles: number;
  /** Shortest wait between top-up summons. */
  resummonMs: number;
  /** Phase 3: tells take this fraction of the time, charges go this much faster. */
  rage: { tell: number; speed: number };
}

/**
 * The King for a level of this difficulty (1–10; his throne is 8). Higher is
 * a faster charge, shorter tells and windows, and bigger herds, but the dizzy
 * and out-of-breath windows never drop below 2 s and herds stay 4–6.
 */
export function goatKingConfig(difficulty: number): KingConfig {
  const d = Math.max(1, Math.min(10, Math.round(difficulty)));
  return {
    throneTauntMs: 4000,
    riseMs: 1300,
    stampMs: 800,
    pawMs: 1000 - 30 * d,
    chargeSpeed: 420 + 20 * d,
    chargeMaxMs: 4500,
    dizzyMs: Math.max(2000, 3200 - 100 * d),
    hurtMs: 1200,
    hopSpeed: 240,
    hopVelocity: -600,
    walkSpeed: 180,
    screamWindupMs: 1100 - 30 * d,
    screamMs: 700,
    herdGapMs: 1600,
    breathMs: Math.max(2000, 3400 - 100 * d),
    herdSize: Math.min(KING.kidCap, 3 + Math.ceil(d / 3)),
    screamPower: 1.6,
    screamReachTiles: 16,
    resummonMs: 1500,
    rage: { tell: 0.65, speed: 1.15 },
  };
}

export type KingMode =
  | "throne"
  | "rise"
  | "stamp"
  | "paw"
  | "charge"
  | "dizzy"
  | "toDais"
  | "screamWindup"
  | "scream"
  | "breath"
  | "herd"
  | "hurt"
  | "defeated";

type Move = "charge" | "scream" | "herd";
type Phase = 1 | 2 | 3;

export interface KingState {
  cfg: KingConfig;
  phase: Phase;
  hitsLeft: number;
  hitsThisPhase: number;
  mode: KingMode;
  /** Time left in this mode. */
  t: number;
  facing: 1 | -1;
  /** Screams so far this phase (out of breath after every second one). */
  screams: number;
  summonCooldownMs: number;
  /** Phase 3's moves still to come this round. */
  bag: Move[];
  seed: number;
  /** Events to announce on the next step (a change made outside `step`). */
  pending: string[];
  /** Set by a hit: hop back on the next step. */
  hopPending: boolean;
}

const EPS = 1e-6;

/** Park–Miller: the same fight every time for the same difficulty (and testable). */
function nextRand(s: KingState): number {
  s.seed = (s.seed * 16807) % 2147483647;
  return (s.seed - 1) / 2147483646;
}

function shuffledMoves(s: KingState): Move[] {
  const out: Move[] = ["charge", "scream", "herd"];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(s) * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

const OPEN: readonly KingMode[] = ["dizzy", "breath"];
const HARMFUL: readonly KingMode[] = ["charge"];
/** Modes in which he tops the fainters back up. */
const FIGHTING: readonly KingMode[] = ["stamp", "paw", "charge", "dizzy", "toDais", "screamWindup", "scream", "breath", "herd"];

const FAINTER_SPOT: Record<Phase, SummonSpot> = { 1: "throne", 2: "scaffolds", 3: "row" };
/** How many fainters his stamp calls at the start of each phase (and after each hit). */
const STAMP_FAINTERS: Record<Phase, number> = { 1: 2, 2: 3, 3: 3 };

export const GOAT_KING: BossDef<KingState> = {
  id: "goatKing",
  width: KING.width,
  height: KING.height,
  artScale: KING.artScale,
  throne: { texture: KEEP_ART.goatThrone, dx: KING.throneDx },
  // Crownless and bewildered, he sits down.
  defeatedTexture: KEEP_ART.goatKingSeated,
  initial: (difficulty, opts) => {
    const cfg = goatKingConfig(difficulty);
    return {
      cfg,
      phase: 1,
      hitsLeft: 3 * KING.hitsPerPhase,
      hitsThisPhase: 0,
      mode: opts.throne ? "throne" : "rise",
      t: opts.throne ? cfg.throneTauntMs : cfg.riseMs,
      facing: -1,
      screams: 0,
      summonCooldownMs: 0,
      bag: [],
      seed: 4242 + Math.round(difficulty),
      pending: opts.throne ? [] : ["rise"],
      hopPending: false,
    };
  },
  step(prev, sense, dtMs) {
    const s: KingState = { ...prev, t: prev.t - dtMs, summonCooldownMs: Math.max(0, prev.summonCooldownMs - dtMs), bag: prev.bag.slice(), pending: [] };
    const cfg = s.cfg;
    const actions: BossAction[] = [];
    const events: string[] = prev.pending.slice();
    let vx = 0;
    let jump = 0;
    const rage = s.phase === 3;
    const tell = rage ? cfg.rage.tell : 1;
    const faceArni = () => {
      if (sense.arniDx !== 0) s.facing = sense.arniDx < 0 ? -1 : 1;
    };
    const enter = (mode: KingMode, ms: number) => {
      s.mode = mode;
      s.t = ms;
    };
    let summoned = false;
    const callFainters = (n: number) => {
      const count = Math.min(n, KING.fainterCap - (sense.fainters ?? 0));
      s.summonCooldownMs = cfg.resummonMs;
      if (count <= 0) return;
      summoned = true;
      actions.push({ kind: "summon", enemy: "fainter", count, at: FAINTER_SPOT[s.phase] });
      events.push("summon");
    };
    const stamp = () => {
      enter("stamp", cfg.stampMs);
      events.push("stamp");
      callFainters(STAMP_FAINTERS[s.phase]);
    };
    const paw = () => {
      enter("paw", cfg.pawMs * tell);
      faceArni();
      events.push("paw");
    };
    const windUp = () => {
      enter("screamWindup", cfg.screamWindupMs * tell);
      faceArni();
      events.push("screamWindup");
    };
    const herd = () => {
      enter("herd", cfg.herdGapMs * (rage ? tell : 1));
      events.push("herd");
      const count = Math.min(cfg.herdSize, KING.kidCap - (sense.kids ?? 0));
      if (count > 0) actions.push({ kind: "summon", enemy: "kid", count, at: "right" });
    };
    const startPhase = () => {
      s.screams = 0;
      if (s.phase === 2) enter("toDais", 0);
      else stamp();
    };
    /** What he does next, once a move is over. */
    const nextMove = () => {
      if (s.phase === 1) return paw();
      if (s.phase === 2) return windUp();
      if (!s.bag.length) s.bag = shuffledMoves(s);
      const move = s.bag.shift();
      if (move === "charge") paw();
      else if (move === "scream") windUp();
      else herd();
    };

    switch (s.mode) {
      case "defeated":
        return { state: s, vx: 0, jump: 0, actions: [], events };

      case "throne":
        faceArni();
        if (s.t <= EPS) {
          s.t = cfg.throneTauntMs;
          events.push("throneTaunt");
        }
        break;

      case "rise":
        if (s.t <= EPS) {
          faceArni();
          startPhase();
        }
        break;

      case "stamp":
        if (s.t <= EPS) {
          if (s.phase === 2) windUp();
          else nextMove();
        }
        break;

      case "paw":
        if (s.t <= EPS) {
          enter("charge", cfg.chargeMaxMs);
          events.push("charge");
          vx = s.facing * chargeSpeed(s);
        }
        break;

      case "charge":
        if (sense.goatAhead || sense.wallAhead) {
          events.push("crash");
          if (sense.goatAhead) events.push("goatCrash");
          enter("dizzy", cfg.dizzyMs);
          events.push("dizzy");
        } else if (s.t <= EPS) {
          enter("dizzy", cfg.dizzyMs);
          events.push("dizzy");
        } else {
          vx = s.facing * chargeSpeed(s);
          actions.push({ kind: "barge" });
        }
        break;

      case "dizzy":
        if (s.t <= EPS) {
          events.push("recover");
          nextMove();
        }
        break;

      case "toDais": {
        const home = sense.homeDx ?? 0;
        if (Math.abs(home) <= 12) {
          faceArni();
          stamp();
        } else {
          s.facing = home < 0 ? -1 : 1;
          vx = s.facing * cfg.walkSpeed;
        }
        break;
      }

      case "screamWindup":
        if (s.t <= EPS) {
          enter("scream", cfg.screamMs);
          s.screams += 1;
          events.push("scream");
          actions.push({ kind: "scream", power: cfg.screamPower, reachTiles: cfg.screamReachTiles, startleAll: true });
        }
        break;

      case "scream":
        if (s.t <= EPS) {
          if (s.screams % 2 === 0) {
            enter("breath", cfg.breathMs);
            events.push("breath");
          } else if (s.phase === 2) herd();
          else nextMove();
        }
        break;

      case "breath":
        if (s.t <= EPS) {
          events.push("recover");
          if (s.phase === 2) herd();
          else nextMove();
        }
        break;

      case "herd":
        if (s.t <= EPS) nextMove();
        break;

      case "hurt": {
        if (s.hopPending) {
          s.hopPending = false;
          jump = cfg.hopVelocity;
          events.push("hop");
        }
        const away = sense.arniDx === 0 ? -s.facing : sense.arniDx < 0 ? 1 : -1;
        if (s.t > cfg.hurtMs - 500) vx = away * cfg.hopSpeed;
        if (s.t <= EPS) startPhase();
        break;
      }
    }

    // Fairness: never fewer than 2 fainters about, so there's always a step up to his crown.
    if (!summoned && FIGHTING.indexOf(s.mode) >= 0 && sense.fainters !== undefined && sense.fainters < KING.fainterMin && s.summonCooldownMs <= EPS) {
      callFainters(KING.fainterMin - sense.fainters);
    }
    return { state: s, vx, jump, actions, events };
  },
  hit(s, how: HitHow = "stomp") {
    if (how !== "stomp" || OPEN.indexOf(s.mode) < 0) return { state: s, result: "immune" };
    const hitsLeft = s.hitsLeft - 1;
    if (hitsLeft <= 0) return { state: { ...s, hitsLeft: 0, mode: "defeated", t: 0 }, result: "defeated" };
    const next = s.hitsThisPhase + 1 >= KING.hitsPerPhase;
    return {
      state: {
        ...s,
        hitsLeft,
        hitsThisPhase: next ? 0 : s.hitsThisPhase + 1,
        phase: next ? ((s.phase + 1) as Phase) : s.phase,
        mode: "hurt",
        t: s.cfg.hurtMs,
        hopPending: true,
        bag: next ? [] : s.bag,
      },
      result: "hit",
    };
  },
  vulnerable: (s) => OPEN.indexOf(s.mode) >= 0,
  harmless: (s) => HARMFUL.indexOf(s.mode) < 0,
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: (s) => s.mode === "throne",
  guardsBeaten: (s) => (s.mode === "throne" ? { ...s, mode: "rise", t: s.cfg.riseMs, pending: ["rise"] } : s),
  hitsLeft: (s) => s.hitsLeft,
  maxHits: () => 3 * KING.hitsPerPhase,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  texture(s) {
    switch (s.mode) {
      case "throne":
      case "defeated":
        return KEEP_ART.goatKingSeated;
      case "paw":
      case "charge":
        return KEEP_ART.goatKingCharge;
      case "dizzy":
      case "breath":
      case "hurt":
        return KEEP_ART.goatKingDizzy;
      default:
        return KEEP_ART.goatKing;
    }
  },
};

function chargeSpeed(s: KingState): number {
  return s.cfg.chargeSpeed * (s.phase === 3 ? s.cfg.rage.speed : 1);
}

// ── Where his goats appear ─────────────────────────────────────────

export interface SummonPoint {
  /** Centre x (px). */
  x: number;
  /** The surface it lands on (px): its feet end up here. */
  landY: number;
}

/** Runs of one-way scaffold (standable, not solid) inside the arena, a few rows above its floor. */
function scaffoldRuns(level: Level, arena: Arena): { tx0: number; tx1: number; ty: number }[] {
  const runs: { tx0: number; tx1: number; ty: number }[] = [];
  for (let ty = arena.floorTy - 4; ty <= arena.floorTy; ty++) {
    let start = -1;
    for (let tx = arena.leftTx; tx <= arena.rightTx + 1; tx++) {
      const tile = tx <= arena.rightTx ? level.tiles[ty]?.[tx] : null;
      const ledge = tile != null && TILE_PROPS[tile].standable && !isSolidTile(level, tx, ty);
      if (ledge && start < 0) start = tx;
      if (!ledge && start >= 0) {
        runs.push({ tx0: start, tx1: tx - 1, ty });
        start = -1;
      }
    }
  }
  return runs.sort((a, b) => a.tx0 - b.tx0);
}

/** `n` floor spots spread evenly between the arena's left side and the throne. */
function floorRow(arena: Arena, n: number): SummonPoint[] {
  const floor = (arena.floorTy + 1) * T;
  const left = arena.leftTx + 2;
  const right = arena.rex.tx - 2;
  const out: SummonPoint[] = [];
  for (let i = 0; i < n; i++) {
    const tx = n === 1 ? Math.round((left + right) / 2) : Math.round(left + ((right - left) * i) / (n - 1));
    out.push({ x: (tx + 0.5) * T, landY: floor });
  }
  return out;
}

/**
 * Where `count` of the King's goats appear: dropped from the throne onto the
 * floor before it, on both scaffolds plus the floor by his dais (phase 2's
 * stair), in a row across the floor (phase 3), or a kid herd side by side
 * coming in from the right wall.
 */
export function kingSummonSpots(level: Level, arena: Arena, at: SummonSpot, count: number): SummonPoint[] {
  if (count <= 0) return [];
  const floor = (arena.floorTy + 1) * T;
  const out: SummonPoint[] = [];
  switch (at) {
    case "throne":
      for (let i = 0; i < count; i++) out.push({ x: (Math.max(arena.leftTx + 1, arena.rex.tx - 2 - 2 * i) + 0.5) * T, landY: floor });
      return out;
    case "right":
      for (let i = 0; i < count; i++) out.push({ x: (Math.max(arena.leftTx, arena.rightTx - i) + 0.5) * T, landY: floor });
      return out;
    case "row":
      return floorRow(arena, count);
    case "scaffolds": {
      const spots: SummonPoint[] = scaffoldRuns(level, arena).map((r) => ({ x: ((r.tx0 + r.tx1) / 2 + 0.5) * T, landY: r.ty * T }));
      spots.push({ x: (arena.rex.tx - 3 + 0.5) * T, landY: floor });
      const extra = floorRow(arena, Math.max(1, count));
      for (let i = 0; spots.length < count && i < extra.length; i++) spots.push(extra[i]);
      return spots.slice(0, count);
    }
  }
}
