/**
 * Sky Rex, World 5's final boss (Arni 2 preview only): Rex again, on an
 * airship deck, in a flying helmet, and he has been taking notes. He fights
 * with Rex's own moves (the jump and the charge, and his taunts) and borrows
 * one move from each boss Arni has already beaten:
 *   phase 1  Rex's own moves, plus Banana Split's fast dash across the deck,
 *   phase 2  plus Captain Plantain's cannon (whip a ball back and it stuns him),
 *   phase 3  both together (a volley, then a dash straight after), and faster.
 *
 * Like Rex he can only be hurt while dizzy, which a charge or a dash into the
 * wall brings on, and which a whipped-back cannonball brings on early. Every
 * phase is `hitsPerPhase` hits, so he has more health than v1's Rex. Every
 * timing, speed and the difficulty input (1–10; hard mode passes a higher one
 * in Milestone 8) live here, pure. The numbers are borrowed from the others
 * (boss.ts, bananaSplit.ts, plantain.ts) rather than copied.
 */
import { bossConfig } from "./boss.js";
import { SPLIT } from "./bananaSplit.js";
import { plantainConfig } from "./plantain.js";
import type { BossAction, BossDef } from "./bossDef.js";
import { clampDifficulty, pushOf, rampOf, tuningOf, type TuningInput } from "./bossTuning.js";
import { SKY_REX_ART } from "./skyRexArt.js";

export const SKY_REX = {
  introMs: 1500,
  size: { width: 108, height: 148 },
  /** The first moments of a jump still read "grounded": he can't land before this. */
  jumpMinAirMs: 350,
  /** A jump that never reports a landing ends after this long. */
  jumpMaxMs: 1600,
  /** The dash's telegraph: at least 400 ms even at phase 3's pace (480 / 1.2). */
  dashWindupMs: 480,
  /** No dash is faster than this (px/s), whatever the difficulty and pace. */
  dashMaxSpeed: 900,
  /** How long after the last hit's hop he is hurt, and how much of that he hops back for. */
  hurtHopMs: 500,
  /** A taunt every this many moves. */
  tauntEvery: 4,
} as const;

export type SkyRexPhase = 1 | 2 | 3;
export type SkyRexMove = "jump" | "charge" | "dash" | "cannon" | "fireDash";

/**
 * What he does, in order, in each phase (it wraps round). A charge or a dash
 * always ends in a dizzy spell and a cannon ball can be whipped back at him,
 * so every few moves give Arni a way in.
 */
export const SKY_REX_SCHEDULE: Record<SkyRexPhase, readonly SkyRexMove[]> = {
  1: ["jump", "charge", "dash", "jump", "dash"],
  2: ["cannon", "charge", "jump", "cannon", "dash", "jump"],
  3: ["fireDash", "jump", "cannon", "charge", "fireDash", "dash"],
};

export function moveAt(phase: SkyRexPhase, step: number): SkyRexMove {
  const list = SKY_REX_SCHEDULE[phase];
  return list[step % list.length];
}

/** The phase after `hits` hits. */
export function skyRexPhase(hits: number, hitsPerPhase: number): SkyRexPhase {
  return Math.min(3, 1 + Math.floor(hits / hitsPerPhase)) as SkyRexPhase;
}

export interface SkyRexConfig {
  hitsPerPhase: number;
  /** Time spent waiting (facing Arni) between moves (ms), before the phase's pace. */
  pauseMs: number;
  /** Rex's windup before a charge, the dash's shorter one, and the cannon's raise (Plantain's aim time). */
  windupMs: number;
  dashWindupMs: number;
  aimMs: number;
  hurtMs: number;
  chargeSpeed: number;
  /** Banana Split's speed-up on the charge. */
  dashSpeed: number;
  /** Rex's hop (also his jump at Arni). */
  hopSpeed: number;
  hopVelocity: number;
  jumpMinAirMs: number;
  jumpMaxMs: number;
  /** A charge or dash that finds no wall ends after this long. */
  moveMaxMs: number;
  /** Muzzle speed (px/s) before the phase's pace. */
  ballSpeed: number;
  /** Cannonballs per volley, by phase. */
  volley: Record<SkyRexPhase, number>;
  /** How long he stays dizzy, by phase (index = phase - 1). */
  dizzyMs: readonly [number, number, number];
  /** How much faster everything goes, by phase (times and speeds). */
  pace: Record<SkyRexPhase, number>;
}

/**
 * Sky Rex for a level of the given difficulty (1–15) and hard flag. With `push` = `pushOf`
 * (0 today, up to 8): the phase pace is 1 + 0.01/push, 1 + 0.02/push and 1.2 + 0.025/push
 * (phase 3 capped at 1.4); phase 2's volley gains a second ball at a push of 4; the dash's
 * windup is 400 ms x the fastest pace (480 today), so its telegraph is never under 400 ms
 * at pace; each dizzy window is today's formula on `rampOf`, never under 2 s.
 */
export function skyRexConfig(tuning: TuningInput): SkyRexConfig {
  const raw = tuningOf(tuning);
  // Whole difficulties only (4.4 is 4), as for Rex, so every borrowed config agrees.
  const t = { ...raw, difficulty: clampDifficulty(raw.difficulty) };
  const d = rampOf(t);
  const push = pushOf(t);
  const rex = bossConfig(t);
  const ball = plantainConfig(t);
  const pace = { 1: roundTo(1 + 0.01 * push, 1000), 2: roundTo(1 + 0.02 * push, 1000), 3: roundTo(Math.min(1.4, 1.2 + 0.025 * push), 1000) };
  return {
    hitsPerPhase: t.difficulty >= 8 ? 3 : 2,
    pauseMs: Math.round(Math.max(450, 900 - 30 * d)),
    windupMs: rex.windupMs,
    dashWindupMs: Math.round((SKY_REX.dashWindupMs / 1.2) * pace[3]),
    aimMs: ball.aimMs,
    hurtMs: rex.hurtMs,
    chargeSpeed: rex.phases[2].chargeSpeed,
    dashSpeed: rex.phases[2].chargeSpeed * SPLIT.speedUp,
    hopSpeed: rex.hopSpeed,
    hopVelocity: rex.hopVelocity,
    jumpMinAirMs: SKY_REX.jumpMinAirMs,
    jumpMaxMs: SKY_REX.jumpMaxMs,
    moveMaxMs: rex.chargeMaxMs,
    ballSpeed: ball.ballSpeed,
    volley: { 1: 0, 2: push >= 4 ? 2 : 1, 3: 2 },
    // The windows stay near the 2 s a kid needs, even at the top difficulty.
    dizzyMs: [Math.round(Math.max(2000, 3300 - 100 * d)), Math.round(Math.max(2000, 3000 - 100 * d)), Math.round(Math.max(2000, 2600 - 50 * d))],
    pace,
  };
}

const roundTo = (x: number, k: number): number => Math.round(x * k) / k;

type Mode = "intro" | "pause" | "windup" | "charge" | "dash" | "jump" | "aim" | "dizzy" | "hurt" | "defeated";
type Facing = 1 | -1;

export interface SkyRexState {
  cfg: SkyRexConfig;
  mode: Mode;
  /** Ms in this mode. */
  t: number;
  facing: Facing;
  phase: SkyRexPhase;
  hits: number;
  /** Which move of the schedule is next. */
  step: number;
  /** The move in progress (during a windup: which move it leads into). */
  move: SkyRexMove | null;
  /** After this cannon volley, dash (phase 3's both-together move). */
  thenDash: boolean;
  /** A hit's hop back, not yet launched. */
  hopPending: boolean;
  /** The hit that just landed began a new phase: announce it when he has recovered. */
  announce: boolean;
}

/** A charge or dash's speed (px/s) in a phase of the given pace; the dash is capped. */
const speedOf = (move: "dash" | "charge", c: SkyRexConfig, pace: number): number => (move === "dash" ? Math.min(SKY_REX.dashMaxSpeed, c.dashSpeed * pace) : c.chargeSpeed * pace);

const toward = (dx: number): Facing => (dx < 0 ? -1 : 1);

export const SKY_REX_BOSS: BossDef<SkyRexState> = {
  id: "skyRex",
  staysInArena: true,
  width: SKY_REX.size.width,
  height: SKY_REX.size.height,
  defeatedTexture: SKY_REX_ART.defeated,
  cannonballs: true,
  initial: (tuning) => ({
    cfg: skyRexConfig(tuning),
    mode: "intro",
    t: 0,
    facing: -1,
    phase: 1,
    hits: 0,
    step: 0,
    move: null,
    thenDash: false,
    hopPending: false,
    announce: false,
  }),
  step(prev, sense, dtMs) {
    const c = prev.cfg;
    const s: SkyRexState = { ...prev, t: prev.t + dtMs };
    const actions: BossAction[] = [];
    const events: string[] = [];
    const pace = c.pace[s.phase];
    let vx = 0;
    let jump = 0;
    const face = () => {
      if (sense.arniDx !== 0) s.facing = toward(sense.arniDx);
    };
    const go = (mode: Mode) => {
      s.mode = mode;
      s.t = 0;
    };
    const dizzy = (ev: string) => {
      events.push(ev, "dizzy");
      s.move = null;
      s.thenDash = false;
      go("dizzy");
    };
    const startWindup = (move: "charge" | "dash") => {
      face();
      s.move = move;
      go("windup");
      events.push(move === "dash" ? "dashWindup" : "windup");
    };
    const begin = (move: SkyRexMove) => {
      switch (move) {
        case "charge":
        case "dash":
          startWindup(move);
          break;
        case "jump":
          face();
          s.move = move;
          go("jump");
          jump = c.hopVelocity;
          events.push("jump");
          break;
        case "cannon":
        case "fireDash":
          face();
          s.move = move;
          s.thenDash = move === "fireDash";
          go("aim");
          events.push("aim");
          break;
      }
    };

    switch (s.mode) {
      case "defeated":
        break;

      case "intro":
        face();
        if (prev.t === 0) events.push("taunt");
        if (s.t >= SKY_REX.introMs) go("pause");
        break;

      case "pause":
        face();
        if (s.t >= c.pauseMs / pace) {
          const move = moveAt(s.phase, s.step);
          s.step += 1;
          // A word now and then, between moves.
          if (s.step % SKY_REX.tauntEvery === 0) events.push("taunt");
          begin(move);
        }
        break;

      case "windup": {
        const ms = s.move === "dash" ? c.dashWindupMs : c.windupMs;
        if (s.t >= ms / pace) {
          const move = s.move === "dash" ? "dash" : "charge";
          events.push(move);
          go(move);
          vx = s.facing * speedOf(move, c, pace);
        }
        break;
      }

      case "charge":
      case "dash": {
        const dash = s.mode === "dash";
        if (sense.wallAhead) dizzy(dash ? "crash" : "slam");
        else if (s.t >= c.moveMaxMs) dizzy("tired");
        else vx = s.facing * speedOf(dash ? "dash" : "charge", c, pace);
        break;
      }

      case "jump":
        // Leaps at Arni and comes down with a thump. The first frames still read "grounded".
        if ((sense.grounded && s.t >= c.jumpMinAirMs) || s.t >= c.jumpMaxMs) {
          if (sense.grounded) events.push("land");
          go("pause");
          s.move = null;
        } else vx = s.facing * c.hopSpeed * pace;
        break;

      case "aim":
        face();
        if (s.t >= c.aimMs / pace) {
          events.push("fire");
          for (let i = 0; i < c.volley[s.phase]; i++) {
            const n = c.volley[s.phase];
            // A pair flies at Arni's head and his belly (y is down, Arni is about 48 px tall): both reach him.
            const spread = n === 1 ? 0 : (i === 0 ? -1 : 1) * 20;
            actions.push({ kind: "cannon", dx: sense.arniDx, dy: sense.arniDy - 24 + spread, speed: c.ballSpeed * pace });
          }
          if (s.thenDash) {
            s.thenDash = false;
            startWindup("dash");
          } else {
            s.move = null;
            go("pause");
          }
        }
        break;

      case "dizzy":
        if (s.t >= c.dizzyMs[s.phase - 1]) {
          events.push("recover");
          go("pause");
        }
        break;

      case "hurt": {
        const away = (sense.arniDx === 0 ? -s.facing : -Math.sign(sense.arniDx)) as Facing;
        if (s.hopPending) {
          s.hopPending = false;
          jump = c.hopVelocity;
          events.push("hop");
        }
        if (s.t < SKY_REX.hurtHopMs) vx = away * c.hopSpeed;
        if (s.t >= c.hurtMs) {
          if (s.announce) {
            s.announce = false;
            events.push(s.phase === 2 ? "phase2" : "phase3");
          }
          go("pause");
        }
        break;
      }
    }
    return { state: s, vx, jump, actions, events };
  },
  hit(s, how) {
    // A whipped-back cannonball stuns him, whatever he was doing, unless he is already open or out of the fight.
    if (how === "reflect") {
      if (s.mode === "dizzy" || s.mode === "hurt" || s.mode === "intro" || s.mode === "defeated") return { state: s, result: "immune" };
      return { state: { ...s, mode: "dizzy", t: 0, move: null, thenDash: false }, result: "hit" };
    }
    if (s.mode !== "dizzy") return { state: s, result: "immune" };
    const hits = s.hits + 1;
    if (hits >= 3 * s.cfg.hitsPerPhase) return { state: { ...s, hits, mode: "defeated", t: 0 }, result: "defeated" };
    const phase = skyRexPhase(hits, s.cfg.hitsPerPhase);
    return { state: { ...s, hits, phase, mode: "hurt", t: 0, hopPending: true, announce: phase !== s.phase, move: null, step: phase !== s.phase ? 0 : s.step }, result: "hit" };
  },
  // A new stage opens with him ready and waiting, whatever he was doing: hits, phase and schedule step carry over.
  // If the hit that ended the stage opened a new phase, he opens the next stage in that hit's hurt hop, and his
  // phase shout (and its shake) comes when it ends, as it would have on the deck.
  carry: (s) =>
    s.announce
      ? { ...s, mode: "hurt", t: 0, move: null, thenDash: false, hopPending: true }
      : { ...s, mode: "pause", t: 0, move: null, thenDash: false, hopPending: false, announce: false },
  vulnerable: (s) => s.mode === "dizzy",
  harmless: (s) => s.mode === "dizzy" || s.mode === "hurt" || s.mode === "intro" || s.mode === "defeated",
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: () => false,
  guardsBeaten: (s) => s,
  hitsLeft: (s) => 3 * s.cfg.hitsPerPhase - s.hits,
  maxHits: (s) => 3 * s.cfg.hitsPerPhase,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  // The dash shares the charge's picture, so it gets speed lines from its wind-up on (the charge gets none).
  speedLines: (s) => s.move === "dash" && (s.mode === "windup" || s.mode === "dash"),
  texture(s) {
    const A = SKY_REX_ART;
    if (s.mode === "dizzy") return A.dizzy;
    if (s.mode === "hurt") return A.hurt;
    if (s.mode === "aim") return A.fire;
    if (s.mode === "windup" || s.mode === "charge" || s.mode === "dash") return A.dash;
    return A.idle;
  },
};
