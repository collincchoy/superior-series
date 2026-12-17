/**
 * The Goat King, Goat Keep's boss (Arni 2 preview only): a giant crowned
 * goat on a mountain throne who fights with the other goats' moves.
 * Design: docs/arni-keep-levels.md, "The Goat King fight".
 *
 *  Phase 1  The Charge: paws (a ram's tell, bigger) and charges the length
 *           of the arena. He stamps and 2 fainters drop in from the throne at
 *           the start and after each hit; at the very first stamp one of them
 *           lands already fainted in the middle of the floor, in his first
 *           charge's path, so the first charge teaches the trick.
 *           - A fainted (or stiff) goat in his path knocks him to his KNEES:
 *             open for dizzyMs + 1.5 s, with his crown lowered into reach of a
 *             normal jump (the runtime shrinks his body, `bodyHeight`).
 *           - A wall, or a charge that runs out of time, leaves him dizzy,
 *             standing, for only 60% of dizzyMs (at least 1.5 s): the crown is
 *             still high, so that is for a charged jump or a goat nearby.
 *  Phase 2  The Scream: back on his dais he screams (big rings that shove,
 *           never hurt, and faint every goat in the arena) and is out of breath
 *           after EVERY scream (3.2 s at least), then calls a kid herd: windup,
 *           scream, breath, herd, windup. Crouching on the ground braces
 *           against a ring (the runtime prompts for it).
 *  Phase 3  The King's Rage: charge, scream and herd in a shuffled order with
 *           shorter tells; his fainters line up in a row across the floor; he
 *           is out of breath after every second scream.
 *
 * Two crown hits a phase, 6 in all. He's hurt only by a stomp on his crown
 * while he's kneeling, dizzy or out of breath (whips, fire and pounds bounce
 * off), and only his charge hurts to touch. There are always at least 2
 * fainters about (he resummons), never more than 6, and never more than 6 kids.
 * Every window he opens (kneel, dizzy, breath) is at least 1.5 s, and the
 * crown is within a normal jump while he kneels; a hit always leaves him
 * hurt and then back to his opening move for the phase.
 *
 * Pure, like every BossDef: the arena runtime (scenes/systems/Boss.ts) feeds
 * it senses and turns its actions into goats, rings and barges.
 */
import type { BossAction, BossDef, HitHow, SummonSpot } from "./bossDef.js";
import { pushOf, rampOf, tuningOf, type TuningInput } from "./bossTuning.js";
import { KEEP_ART } from "./keepArt.js";

/** Fixed facts about the King and his arena. */
export const KING = {
  /** His body. About 3.6 tiles to the top of the hitbox: a normal jump (185 px) falls short; a fainted goat's back (+56) or a charged jump reaches. */
  width: 136,
  height: 232,
  /** On his knees (a goat crash): this tall, so his crown is within a normal jump (185 px). */
  kneelHeight: 140,
  /** His 192 px art drawn to fit that body. */
  artScale: 1.2,
  /** His throne stands this far right of where he sits (keep-goat-throne, 240 wide: x 92–96, against the arena wall). */
  throneDx: 190,
  /** Hits to win each phase today; `goatKingConfig` adds one past a push of 3. */
  hitsPerPhase: 2,
  /** He keeps at least this many fainting goats in the arena, and calls no more past the cap. */
  fainterMin: 2,
  fainterCap: 6,
  /** Kids standing at once, at most. */
  kidCap: 6,
} as const;

export interface KingConfig {
  /** Hits to win each phase (he is beaten after three phases of these). */
  hitsPerPhase: number;
  throneTauntMs: number;
  riseMs: number;
  stampMs: number;
  pawMs: number;
  chargeSpeed: number;
  chargeMaxMs: number;
  dizzyMs: number;
  /** A wall crash or a timed-out charge: standing dizzy for this long (60% of dizzyMs, at least 1.5 s). */
  dizzyShortMs: number;
  /** A goat crash: on his knees for this long (dizzyMs + 1.5 s). */
  kneelMs: number;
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

/** How long a wall crash leaves him dizzy, given the full dizzy window. */
const shortDizzy = (dizzyMs: number): number => Math.max(1500, Math.round(dizzyMs * 0.6));

/**
 * The King for a level of this difficulty (1–15; his throne is 8). Higher is
 * a faster charge, shorter tells and windows, and bigger herds, but the dizzy
 * window never drops below 2 s, the out-of-breath one below 3.2 s, and herds stay 4–6.
 * Hits per phase: 2, or 3 at a `pushOf` of 3 or more (difficulty 13+, or hard mode).
 * Past difficulty 10 the linear terms run on `rampOf`; the charge is capped at 720 px/s,
 * the paw and scream tells at 500 / 600 ms.
 */
export function goatKingConfig(tuning: TuningInput): KingConfig {
  const t = tuningOf(tuning);
  const d = rampOf(t);
  const dizzyMs = Math.round(Math.max(2000, 3200 - 100 * d));
  return {
    hitsPerPhase: KING.hitsPerPhase + (pushOf(t) >= 3 ? 1 : 0),
    throneTauntMs: 4000,
    riseMs: 1300,
    stampMs: 800,
    pawMs: Math.round(Math.max(500, 1000 - 30 * d)),
    chargeSpeed: Math.round(Math.min(720, 420 + 20 * d)),
    chargeMaxMs: 4500,
    dizzyMs,
    dizzyShortMs: shortDizzy(dizzyMs),
    kneelMs: dizzyMs + 1500,
    hurtMs: 1200,
    hopSpeed: 240,
    hopVelocity: -600,
    walkSpeed: 180,
    screamWindupMs: Math.round(Math.max(600, 1100 - 30 * d)),
    screamMs: 700,
    herdGapMs: 1600,
    breathMs: Math.round(Math.max(3200, 4200 - 100 * d)),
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
  | "kneel"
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
  /** Screams so far this phase (phase 3: out of breath after every second one; phase 2: after every one). */
  screams: number;
  summonCooldownMs: number;
  /** Phase 3's moves still to come this round. */
  bag: Move[];
  seed: number;
  /** Events to announce on the next step (a change made outside `step`). */
  pending: string[];
  /** Set by a hit: hop back on the next step. */
  hopPending: boolean;
  /** The fight's first stamp has dropped the lesson goat (already fainted, in his charge's path). */
  taught: boolean;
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

const OPEN: readonly KingMode[] = ["dizzy", "kneel", "breath"];
const HARMFUL: readonly KingMode[] = ["charge"];
/** Modes in which he tops the fainters back up. */
const FIGHTING: readonly KingMode[] = ["stamp", "paw", "charge", "dizzy", "kneel", "toDais", "screamWindup", "scream", "breath", "herd"];

const FAINTER_SPOT: Record<Phase, SummonSpot> = { 1: "throne", 2: "scaffolds", 3: "row" };
/** How many fainters his stamp calls at the start of each phase (and after each hit). */
const STAMP_FAINTERS: Record<Phase, number> = { 1: 2, 2: 3, 3: 3 };

export const GOAT_KING: BossDef<KingState> = {
  id: "goatKing",
  staysInArena: true,
  bracePrompt: true,
  width: KING.width,
  height: KING.height,
  artScale: KING.artScale,
  throne: { texture: KEEP_ART.goatThrone, dx: KING.throneDx },
  // Crownless and bewildered, he sits down.
  defeatedTexture: KEEP_ART.goatKingSeated,
  initial: (tuning, opts) => {
    const cfg = goatKingConfig(tuning);
    return {
      cfg,
      phase: 1,
      hitsLeft: 3 * cfg.hitsPerPhase,
      hitsThisPhase: 0,
      mode: opts.throne ? "throne" : "rise",
      t: opts.throne ? cfg.throneTauntMs : cfg.riseMs,
      facing: -1,
      screams: 0,
      summonCooldownMs: 0,
      bag: [],
      seed: 4242 + Math.round(tuningOf(tuning).difficulty),
      pending: opts.throne ? [] : ["rise"],
      hopPending: false,
      taught: false,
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
    const callFainters = (n: number, lesson = false) => {
      const count = Math.min(n, KING.fainterCap - (sense.minions?.fainter ?? 0));
      s.summonCooldownMs = cfg.resummonMs;
      if (count <= 0) return;
      summoned = true;
      // The fight's first stamp: one goat lands already fainted, mid-floor, so his first charge crashes into it.
      const taught = lesson ? 1 : 0;
      if (count > taught) actions.push({ kind: "summon", enemy: "fainter", count: count - taught, at: FAINTER_SPOT[s.phase], dropTiles: 2 });
      if (taught) actions.push({ kind: "summon", enemy: "fainter", count: 1, at: "middle", dropTiles: 2, fainted: true });
      events.push("summon");
    };
    const stamp = () => {
      enter("stamp", cfg.stampMs);
      events.push("stamp");
      const lesson = s.phase === 1 && !s.taught;
      if (lesson) s.taught = true;
      callFainters(STAMP_FAINTERS[s.phase], lesson);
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
      const count = Math.min(cfg.herdSize, KING.kidCap - (sense.minions?.kid ?? 0));
      if (count > 0) actions.push({ kind: "summon", enemy: "kid", count, at: "right", dropTiles: 0 });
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
        if (sense.obstacleAhead) {
          // A goat in the way: he's knocked to his knees, crown in reach.
          events.push("crash", "goatCrash");
          enter("kneel", cfg.kneelMs);
          events.push("kneel");
        } else if (sense.wallAhead) {
          events.push("crash", "wallCrash");
          enter("dizzy", cfg.dizzyShortMs);
          events.push("dizzy");
        } else if (s.t <= EPS) {
          enter("dizzy", cfg.dizzyShortMs);
          events.push("dizzy");
        } else {
          vx = s.facing * chargeSpeed(s);
          actions.push({ kind: "barge" });
        }
        break;

      case "dizzy":
      case "kneel":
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
          if (s.phase === 2 || s.screams % 2 === 0) {
            enter("breath", cfg.breathMs);
            events.push("breath");
          } else nextMove();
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
    const fainters = sense.minions ? sense.minions.fainter ?? 0 : undefined;
    if (!summoned && FIGHTING.indexOf(s.mode) >= 0 && fainters !== undefined && fainters < KING.fainterMin && s.summonCooldownMs <= EPS) {
      callFainters(KING.fainterMin - fainters);
    }
    return { state: s, vx, jump, actions, events };
  },
  hit(s, how: HitHow = "stomp") {
    if (how !== "stomp" || OPEN.indexOf(s.mode) < 0) return { state: s, result: "immune" };
    const hitsLeft = s.hitsLeft - 1;
    if (hitsLeft <= 0) return { state: { ...s, hitsLeft: 0, mode: "defeated", t: 0 }, result: "defeated" };
    const next = s.hitsThisPhase + 1 >= s.cfg.hitsPerPhase;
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
  maxHits: (s) => 3 * s.cfg.hitsPerPhase,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  bodyHeight: (s) => (s.mode === "kneel" ? KING.kneelHeight : KING.height),
  texture(s) {
    switch (s.mode) {
      case "throne":
      case "defeated":
        return KEEP_ART.goatKingSeated;
      case "paw":
      case "charge":
        return KEEP_ART.goatKingCharge;
      case "dizzy":
      case "kneel":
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
