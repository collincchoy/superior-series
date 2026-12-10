/**
 * Captain Plantain, World 4's boss (Arni 2 preview only): a pirate banana on
 * his ship, firing banana cannonballs. Nothing he does hurts him: Arni must
 * WHIP a cannonball back at him (it stuns him), then stomp or whip him while
 * he is stunned. Three phases, each a number of such hits:
 *   1. a dry deck,
 *   2. knee-deep, the low deck (the hold) flooded,
 *   3. the whole deck under water, Captain Plantain up in the crow's nest.
 * Between phases a warning (the surface pulses, a rumble) comes first, then
 * the flood advances through the level's stepped water program. All timings,
 * health and the difficulty input live here, pure.
 */
import { BOSS_HIT_INSET, type BossAction, type BossDef, type BossSense } from "./bossDef.js";
import { TILE_SIZE } from "./constants.js";
import { pushOf, rampOf, tuningOf, type TuningInput } from "./bossTuning.js";
import { PLANTAIN_ART } from "./plantainArt.js";

/** Arni's box, roughly (for the perch check). */
const ARNI_HALF_WIDTH = 15;
const ARNI_HEIGHT = 48;

export const PLANTAIN = {
  introMs: 1400,
  /** The cannon is raised this long before it fires (the telegraph). Today's; `plantainConfig` tightens it. */
  aimMs: 800,
  hurtMs: 900,
  /** The tide warning before each flood (the surface pulses). */
  warnMs: 1500,
  /** How long the flood takes to move one step; the level's water program uses the same. */
  floodMs: 3200,
  /** After he lands in the nest he is harmless this long, and until Arni is out of his way. */
  perchSettleMs: 500,
  /** Stunned this long, per phase (index = phase - 1). Phase 3 is longest: Arni may need to swim over. Today's; `plantainConfig` tightens them. */
  stunMs: [4200, 4000, 6500] as readonly number[],
  size: { width: 112, height: 150 },
  /** The crow's nest, relative to where he stands on the deck (tiles): left and up. */
  nest: { dxTiles: -4, riseTiles: 4 },
} as const;

export type PlantainPhase = 1 | 2 | 3;

export interface PlantainConfig {
  hitsPerPhase: number;
  /** The cannon is raised this long before it fires (ms). */
  aimMs: number;
  /** Stunned this long, per phase (ms; index = phase - 1). */
  stunMs: readonly number[];
  /** Time from the end of one shot to raising the cannon for the next (ms), per phase. */
  reloadMs: readonly number[];
  /** Cannonballs per volley, per phase. */
  volley: readonly number[];
  /** Muzzle speed (px/s). */
  ballSpeed: number;
  /** Phase 3's depth bananas: how many may be out at once, how often one drops (ms), how fast they sink (px/s). */
  depthMax: number;
  depthEveryMs: number;
  depthSink: number;
}

/**
 * Difficulty 1–15 (hard mode scales it): more hits per phase, quicker reloads, faster balls.
 * `push` = `pushOf` (0 today, up to 8): the aim telegraph is 800 - 25/push (min 600) and each
 * stun is its phase's 4200/4000/6500 - 150/push (min 2500). Past difficulty 10 the linear terms
 * run on `rampOf` and the ball speed is capped at 560 px/s.
 */
export function plantainConfig(tuning: TuningInput): PlantainConfig {
  const t = tuningOf(tuning);
  const d = rampOf(t, 1, false);
  const push = pushOf(t, 1, false);
  const base = Math.max(1500, 2900 - 130 * d);
  return {
    hitsPerPhase: d >= 8 ? 3 : 2,
    aimMs: Math.max(600, PLANTAIN.aimMs - 25 * push),
    stunMs: PLANTAIN.stunMs.map((ms) => Math.max(2500, ms - 150 * push)),
    reloadMs: [base, Math.round(base * 0.9), Math.round(base * 0.9)],
    volley: [1, 1, 2],
    ballSpeed: Math.min(560, 340 + 16 * d),
    depthMax: d >= 8 ? 4 : d >= 4 ? 3 : 2,
    depthEveryMs: 3600 - 150 * d,
    depthSink: 50 + 5 * d,
  };
}

/**
 * Phase 2's crew: banana pirates swing in on ropes (crew.ts) and land on deck while he keeps firing.
 * `firstMs`: from when he starts reloading in phase 2 to the first swing. `everyMs`: between swings.
 * `max`: most pirates on deck (swinging or landed) at once; the next swing waits for a free place.
 * `perSwing`: pirates on one rope-load. New numbers, so none of today's fights change: phases 1 and 3
 * never call the crew.
 */
export interface CrewConfig {
  firstMs: number;
  everyMs: number;
  max: number;
  perSwing: number;
}

export function plantainCrew(tuning: TuningInput): CrewConfig {
  const d = rampOf(tuningOf(tuning), 1, false);
  return { firstMs: 2500, everyMs: Math.max(4200, Math.round(8200 - 320 * d)), max: d >= 6 ? 3 : 2, perSwing: d >= 10 ? 2 : 1 };
}

type Mode = "intro" | "reload" | "aim" | "stunned" | "hurt" | "warn" | "flood" | "perched" | "defeated";

export interface PlantainState {
  mode: Mode;
  t: number;
  facing: 1 | -1;
  phase: PlantainPhase;
  /** Hits landed in this phase. */
  hits: number;
  cfg: PlantainConfig;
  /** Phase 3: ms since the last depth banana. */
  drop: number;
  crew: CrewConfig;
  /** Phase 2: ms (while he is up and about) since the crew was last called, and when the next swing is due. */
  crewMs: number;
  crewDue: number;
}

const toward = (dx: number): 1 | -1 => (dx < 0 ? -1 : 1);

/** Where the cannon fires: at Arni's middle (relative to the boss's feet), a little spread for a second ball. */
function volleyActions(s: PlantainState, sense: BossSense): BossAction[] {
  const n = s.cfg.volley[s.phase - 1];
  const out: BossAction[] = [];
  for (let i = 0; i < n; i++) {
    const spread = n === 1 ? 0 : (i === 0 ? -1 : 1) * 90;
    out.push({ kind: "cannon", dx: sense.arniDx, dy: sense.arniDy - 24 + spread, speed: s.cfg.ballSpeed });
  }
  return out;
}

/** Is Arni (relative to the boss's feet) inside the boss's hitbox? Used so a perch never lands on him. */
export function arniInTheWay(arniDx: number, arniDy: number): boolean {
  const reachX = PLANTAIN.size.width / 2 - BOSS_HIT_INSET.side + ARNI_HALF_WIDTH;
  return Math.abs(arniDx) < reachX && arniDy > -(PLANTAIN.size.height - BOSS_HIT_INSET.top) && arniDy < ARNI_HEIGHT;
}

/** The nest's offset from his deck post, in px (dx left, rise up). */
export const NEST_OFFSET = { dx: PLANTAIN.nest.dxTiles * TILE_SIZE, rise: PLANTAIN.nest.riseTiles * TILE_SIZE } as const;

export const PLANTAIN_BOSS: BossDef<PlantainState> = {
  id: "plantain",
  staysInArena: true,
  width: PLANTAIN.size.width,
  height: PLANTAIN.size.height,
  defeatedTexture: PLANTAIN_ART.defeated,
  cannonballs: true,
  initial: (tuning) => ({ mode: "intro", t: 0, facing: -1, phase: 1, hits: 0, cfg: plantainConfig(tuning), drop: 0, crew: plantainCrew(tuning), crewMs: 0, crewDue: 0 }),
  step(s, sense, dtMs) {
    const t = s.t + dtMs;
    const actions: BossAction[] = [];
    const events: string[] = [];
    const facing = s.mode === "stunned" || s.mode === "defeated" ? s.facing : toward(sense.arniDx);
    // Phase 3: while he's up and about, he drops a depth banana every so often (the scene caps how many).
    let drop = s.drop;
    if (s.phase === 3 && (s.mode === "reload" || s.mode === "aim" || s.mode === "stunned")) {
      drop += dtMs;
      if (drop >= s.cfg.depthEveryMs) {
        drop = 0;
        actions.push({ kind: "depthBanana" });
      }
    }
    // Phase 2: every so often his crew swings in (the scene counts the pirates already on deck).
    let crewMs = s.crewMs;
    let crewDue = s.crewDue;
    if (s.phase === 2 && (s.mode === "reload" || s.mode === "aim" || s.mode === "stunned")) {
      crewMs += dtMs;
      const onDeck = sense.minions?.pirate ?? 0;
      if (crewMs >= crewDue && onDeck < s.crew.max) {
        crewMs = 0;
        crewDue = s.crew.everyMs;
        events.push("crew");
        actions.push({ kind: "swingIn", count: Math.min(s.crew.perSwing, s.crew.max - onDeck) });
      }
    }
    const out = (state: PlantainState) => ({ state: { ...state, facing, drop, crewMs, crewDue }, vx: 0, jump: 0, actions, events });
    const reload = (): PlantainState => ({ ...s, mode: "reload", t: 0 });
    switch (s.mode) {
      case "intro":
        return out(t < PLANTAIN.introMs ? { ...s, t } : reload());
      case "reload":
        if (t < s.cfg.reloadMs[s.phase - 1]) return out({ ...s, t });
        events.push("aim");
        return out({ ...s, mode: "aim", t: 0 });
      case "aim":
        if (t < s.cfg.aimMs) return out({ ...s, t });
        events.push("fire");
        actions.push(...volleyActions(s, sense));
        return out(reload());
      case "stunned":
        if (t < s.cfg.stunMs[s.phase - 1]) return out({ ...s, t });
        events.push("recover");
        return out(reload());
      case "hurt":
        if (t < PLANTAIN.hurtMs) return out({ ...s, t });
        if (s.hits >= s.cfg.hitsPerPhase) {
          events.push("floodWarn");
          actions.push({ kind: "flood", step: "warn" });
          return out({ ...s, mode: "warn", t: 0 });
        }
        return out(reload());
      case "warn":
        if (t < PLANTAIN.warnMs) return out({ ...s, t });
        events.push("flood");
        actions.push({ kind: "flood", step: "advance" });
        // A new phase starts its crew clock over (only phase 2 uses it).
        crewMs = 0;
        crewDue = s.crew.firstMs;
        // The deck going under washes the crew overboard: phase 3 is the Captain's alone.
        if (s.phase === 2) {
          events.push("wash");
          actions.push({ kind: "washCrew" });
        }
        return out({ ...s, mode: "flood", t: 0, phase: (s.phase + 1) as PlantainPhase, hits: 0 });
      case "flood":
        if (t < PLANTAIN.floodMs) return out({ ...s, t });
        if (s.phase === 3) {
          events.push("perch");
          actions.push({ kind: "perch", dx: NEST_OFFSET.dx, rise: NEST_OFFSET.rise });
          return out({ ...s, mode: "perched", t: 0 });
        }
        return out(reload());
      case "perched":
        // Landing in the nest never costs Arni a heart: stay harmless until he's clear of the Captain.
        if (t < PLANTAIN.perchSettleMs || arniInTheWay(sense.arniDx, sense.arniDy)) return out({ ...s, t });
        return out(reload());
      default:
        return out(s);
    }
  },
  hit(s, how) {
    // Only a whipped cannonball hurts him by itself: it stuns (when he is up and about).
    if (how === "reflect") {
      const open = s.mode === "reload" || s.mode === "aim";
      return open ? { state: { ...s, mode: "stunned", t: 0 }, result: "hit" } : { state: s, result: "immune" };
    }
    if (s.mode !== "stunned") return { state: s, result: "immune" };
    const hits = s.hits + 1;
    if (s.phase === 3 && hits >= s.cfg.hitsPerPhase) return { state: { ...s, mode: "defeated", t: 0, hits }, result: "defeated" };
    return { state: { ...s, mode: "hurt", t: 0, hits }, result: "hit" };
  },
  vulnerable: (s) => s.mode === "stunned",
  harmless: (s) => s.mode !== "reload" && s.mode !== "aim",
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: () => false,
  guardsBeaten: (s) => s,
  hitsLeft: (s) => (s.mode === "defeated" ? 0 : (3 - s.phase) * s.cfg.hitsPerPhase + (s.cfg.hitsPerPhase - s.hits)),
  maxHits: (s) => 3 * s.cfg.hitsPerPhase,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  texture(s) {
    const A = PLANTAIN_ART;
    if (s.mode === "stunned") return A.stunned;
    if (s.mode === "hurt" || s.mode === "warn" || s.mode === "flood") return A.hurt;
    if (s.mode === "aim") return A.fire;
    return s.phase === 3 ? A.nest : A.idle;
  },
};

