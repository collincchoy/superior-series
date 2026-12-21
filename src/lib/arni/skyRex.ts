/**
 * Sky Rex, World 5's final boss (Arni 2 preview only): Rex again, on an
 * airship deck, in a flying helmet, and he has been taking notes. He fights
 * with Rex's own moves (the jump and the charge, and his taunts) and borrows
 * one move from each boss Arni has already beaten:
 *   phase 1  Rex's own moves, plus Banana Split's fast dash across the deck,
 *   phase 2  plus Captain Plantain's cannon: a ball (whip it back and it stuns
 *            him) or a spiked roller along the deck (jump it),
 *   phase 3  the roof duel: he straps on a rocket pack and fights from the air.
 *            A bomb run across the roof, a dive bomb on a marked spot (it
 *            leaves him stuck in the balloon head first), and his cannon.
 *
 * On the deck he can only be hurt while dizzy, which a charge or a dash into
 * the wall brings on, and which a whipped-back cannonball brings on early. On
 * the roof every dive leaves him open, so nobody needs to fly; but Arni has a
 * jet pack there, and a stomp on Rex's helmet in mid-air (or a whipped-back
 * ball) knocks him out of the sky early. He flies where he's told (`fly`):
 * through the cloud ledges, with no gravity. Every
 * phase is `hitsPerPhase` hits, so he has more health than v1's Rex. Every
 * timing, speed and the difficulty input (1–10; hard mode passes a higher one
 * in Milestone 8) live here, pure. The numbers are borrowed from the others
 * (boss.ts, bananaSplit.ts, plantain.ts) rather than copied.
 */
import { bossConfig } from "./boss.js";
import { SPLIT } from "./bananaSplit.js";
import { PLANTAIN, plantainConfig } from "./plantain.js";
import type { BossAction, BossDef, BossFlight } from "./bossDef.js";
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
  // ── The roof duel (phase 3); heights are his feet over the floor (px) ──
  /** He hovers here: his helmet is past a normal jump from the high ledge, and his feet clear Arni standing on it. */
  hoverAlt: 340,
  riseSpeed: 520,
  /** Hovering, he drifts to about this far from Arni (px) at this speed (px/s): room to see the next move coming. */
  keepAway: 280,
  driftSpeed: 130,
  /** The bomb run: the warning (ms), his speed (px/s), and a bomb every so often (ms), all but the warning at the phase's pace. */
  bombAimMs: 700,
  bombRunSpeed: 380,
  bombEveryMs: 800,
  /** A bomb goes off on the floor this long after he drops it; its shards fly `speed` x `lifeMs` out, so there is a safe gap between two. */
  bomb: { fuseMs: 1000, n: 6, speed: 240, lifeMs: 420 },
  /** The dive: he lines up over Arni (at most this long), hangs over the marked spot, then drops. */
  stalkSpeed: 560,
  stalkMaxMs: 2300,
  diveAimMs: 800,
  diveSpeed: 950,
  /** Knocked out of the sky, he falls this fast. */
  fallSpeed: 620,
  /** No climb, dive or fall lasts longer than this (ms), whatever the arena says. */
  airMoveMaxMs: 1600,
} as const;

export type SkyRexPhase = 1 | 2 | 3;
export type SkyRexMove = "jump" | "charge" | "dash" | "cannon" | "roller" | "bombRun" | "dive";

/**
 * What he does, in order, in each phase (it wraps round). A charge or a dash
 * always ends in a dizzy spell, so does a dive, and a cannon ball can be
 * whipped back at him, so every few moves give Arni a way in.
 */
export const SKY_REX_SCHEDULE: Record<SkyRexPhase, readonly SkyRexMove[]> = {
  1: ["jump", "charge", "dash", "jump", "dash"],
  2: ["cannon", "charge", "roller", "jump", "cannon", "dash", "roller", "jump"],
  3: ["bombRun", "dive", "cannon", "dive"],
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

type Mode = "intro" | "pause" | "windup" | "charge" | "dash" | "jump" | "aim" | "dizzy" | "hurt" | "defeated" | AirMode;
/** Phase 3 only. */
type AirMode = "takeoff" | "hover" | "bombAim" | "bombRun" | "stalk" | "diveAim" | "dive" | "fall";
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
  /** Ms until the next bomb of a bomb run. */
  bombMs: number;
  /** Dizzy with his head stuck in the balloon (after a dive). */
  stuck: boolean;
  /** A hit's hop back, not yet launched. */
  hopPending: boolean;
  /** The hit that just landed began a new phase: announce it when he has recovered. */
  announce: boolean;
}

/** A charge or dash's speed (px/s) in a phase of the given pace; the dash is capped. */
const speedOf = (move: "dash" | "charge", c: SkyRexConfig, pace: number): number => (move === "dash" ? Math.min(SKY_REX.dashMaxSpeed, c.dashSpeed * pace) : c.chargeSpeed * pace);

/** Up in the air and steady enough for a stomp on the helmet to knock him down. */
const KNOCKABLE: readonly Mode[] = ["hover", "aim", "bombAim", "bombRun", "stalk", "diveAim"];
/** Burning his rocket pack. */
const THRUSTING: readonly Mode[] = ["takeoff", "hover", "aim", "bombAim", "bombRun", "stalk", "diveAim", "dive"];

const toward = (dx: number): Facing => (dx < 0 ? -1 : 1);

/** One of his hits lands: hurt, on to the next phase, or beaten. */
function hurtHim(s: SkyRexState): { state: SkyRexState; result: "hit" | "defeated" } {
  const hits = s.hits + 1;
  if (hits >= 3 * s.cfg.hitsPerPhase) return { state: { ...s, hits, mode: "defeated", t: 0 }, result: "defeated" };
  const phase = skyRexPhase(hits, s.cfg.hitsPerPhase);
  return { state: { ...s, hits, phase, mode: "hurt", t: 0, hopPending: true, announce: phase !== s.phase, move: null, stuck: false, step: phase !== s.phase ? 0 : s.step }, result: "hit" };
}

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
    bombMs: 0,
    stuck: false,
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
    const air = s.phase === 3;
    const altitude = sense.altitude ?? 0;
    /** Phase 3: his vertical speed this frame (px/s, down is positive). */
    let vy = 0;
    /** Hold the hover height, with a gentle bob. */
    const hold = () => {
      if (sense.altitude !== undefined) vy = Math.max(-300, Math.min(300, (altitude - SKY_REX.hoverAlt) * 5)) + Math.sin(s.t / 260) * 24;
    };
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
      s.stuck = ev === "stuck";
      go("dizzy");
    };
    /** Back to waiting for the next move: on his feet, or (phase 3) up in the air. */
    const rest = () => {
      s.move = null;
      s.stuck = false;
      if (air) {
        go("takeoff");
        events.push("takeoff");
      } else go("pause");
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
        case "roller":
          face();
          s.move = move;
          go("aim");
          events.push("aim");
          if (move === "roller") events.push("aimRoll");
          break;
        case "bombRun": {
          // The long way across, whichever side he's on.
          const room = sense.partBounds;
          if (room) s.facing = room.right > -room.left ? 1 : -1;
          else face();
          s.move = move;
          go("bombAim");
          events.push("bombAim");
          break;
        }
        case "dive":
          face();
          s.move = move;
          go("stalk");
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
      case "hover":
        face();
        if (air && s.mode === "pause") {
          rest();
          break;
        }
        if (air) {
          const away = Math.abs(sense.arniDx);
          if (away > SKY_REX.keepAway + 40) vx = s.facing * SKY_REX.driftSpeed;
          else if (away < SKY_REX.keepAway - 40) vx = -s.facing * SKY_REX.driftSpeed;
          hold();
        }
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
        if (air) hold();
        if (s.t >= c.aimMs / pace) {
          events.push("fire");
          const roll = s.move === "roller";
          if (roll) actions.push({ kind: "cannon", dx: s.facing, dy: 0, speed: PLANTAIN.rollSpeed, shot: "roll" });
          for (let i = 0; !roll && i < c.volley[s.phase]; i++) {
            const n = c.volley[s.phase];
            // A pair flies at Arni's head and his belly (y is down, Arni is about 48 px tall): both reach him.
            const spread = n === 1 ? 0 : (i === 0 ? -1 : 1) * 20;
            actions.push({ kind: "cannon", dx: sense.arniDx, dy: sense.arniDy - 24 + spread, speed: c.ballSpeed * pace });
          }
          s.move = null;
          go(air ? "hover" : "pause");
        }
        break;

      // ── The roof duel ──
      case "takeoff":
        face();
        vy = -SKY_REX.riseSpeed;
        if (altitude >= SKY_REX.hoverAlt - 10 || s.t >= SKY_REX.airMoveMaxMs) {
          vy = 0;
          go("hover");
        }
        break;

      case "bombAim":
        hold();
        if (s.t >= SKY_REX.bombAimMs) {
          go("bombRun");
          s.bombMs = SKY_REX.bombEveryMs / 2;
          events.push("bombRun");
        }
        break;

      case "bombRun":
        hold();
        vx = s.facing * SKY_REX.bombRunSpeed * pace;
        s.bombMs -= dtMs * pace;
        if (sense.wallAhead || s.t >= c.moveMaxMs) {
          vx = 0;
          s.move = null;
          go("hover");
        } else if (s.bombMs <= 0) {
          s.bombMs += SKY_REX.bombEveryMs;
          events.push("bomb");
          actions.push({ kind: "bomb", ...SKY_REX.bomb });
        }
        break;

      case "stalk":
        hold();
        face();
        // Never past him in one step, so he settles over Arni.
        vx = Math.max(-SKY_REX.stalkSpeed, Math.min(SKY_REX.stalkSpeed, (sense.arniDx * 1000) / Math.max(dtMs, 1)));
        if (Math.abs(sense.arniDx) < 12 || s.t >= SKY_REX.stalkMaxMs) {
          vx = 0;
          go("diveAim");
          events.push("diveMark");
        }
        break;

      case "diveAim":
        if (s.t >= SKY_REX.diveAimMs) {
          go("dive");
          events.push("dive");
        }
        break;

      case "dive":
        vy = SKY_REX.diveSpeed;
        if (sense.altitude === undefined ? s.t >= 400 : altitude <= 0 || s.t >= SKY_REX.airMoveMaxMs) {
          vy = 0;
          dizzy("stuck");
        }
        break;

      case "fall":
        vy = SKY_REX.fallSpeed;
        if (sense.altitude === undefined ? s.t >= 500 : altitude <= 0 || s.t >= SKY_REX.airMoveMaxMs) {
          vy = 0;
          dizzy("thud");
        }
        break;

      case "dizzy":
        if (s.t >= c.dizzyMs[s.phase - 1]) {
          events.push("recover");
          rest();
        }
        break;

      case "hurt": {
        const away = (sense.arniDx === 0 ? -s.facing : -Math.sign(sense.arniDx)) as Facing;
        if (s.hopPending) {
          s.hopPending = false;
          if (!air) jump = c.hopVelocity;
          events.push("hop");
        }
        // On the roof the same hop is flown: up a little, then down to the floor.
        if (air) vy = s.t < SKY_REX.hurtHopMs / 2 ? -300 : altitude > 0 ? SKY_REX.fallSpeed : 0;
        if (s.t < SKY_REX.hurtHopMs) vx = away * c.hopSpeed;
        if (s.t >= c.hurtMs) {
          if (s.announce) {
            s.announce = false;
            events.push(s.phase === 2 ? "phase2" : "phase3");
          }
          rest();
        }
        break;
      }
    }
    return { state: s, vx, jump, fly: air && prev.mode !== "defeated" ? { vy } : undefined, actions, events };
  },
  hit(s, how) {
    // A whipped-back cannonball stuns him, whatever he was doing, unless he is already open or out of the fight.
    const air = s.phase === 3;
    const knocked = { ...s, t: 0, move: null, stuck: false };
    if (how === "reflect") {
      if (s.mode === "dizzy" || s.mode === "fall" || s.mode === "hurt" || s.mode === "intro" || s.mode === "defeated") return { state: s, result: "immune" };
      return { state: { ...knocked, mode: air ? "fall" : "dizzy" }, result: "hit" };
    }
    // On the roof, a stomp on the helmet knocks him out of the sky (no health lost, but he's open from here).
    if (air && how === "stomp" && KNOCKABLE.indexOf(s.mode) >= 0) return { state: { ...knocked, mode: "fall" }, result: "hit" };
    if (s.mode !== "dizzy" && s.mode !== "fall") return { state: s, result: "immune" };
    return hurtHim(s);
  },
  // A new stage opens with him ready and waiting, whatever he was doing: hits, phase and schedule step carry over.
  // If the hit that ended the stage opened a new phase, he opens the next stage in that hit's hurt hop, and his
  // phase shout (and its shake) comes when it ends, as it would have on the deck.
  carry: (s) =>
    s.announce
      ? { ...s, mode: "hurt", t: 0, move: null, stuck: false, hopPending: true }
      : { ...s, mode: "pause", t: 0, move: null, stuck: false, hopPending: false, announce: false },
  // Each phase is a checkpoint: running out of hearts never costs more than the third of his health Arni was on.
  checkpoint: (before, after) => after.phase !== before.phase,
  vulnerable: (s) => s.mode === "dizzy" || s.mode === "fall",
  harmless: (s) => s.mode === "dizzy" || s.mode === "fall" || s.mode === "takeoff" || s.mode === "hurt" || s.mode === "intro" || s.mode === "defeated",
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: () => false,
  guardsBeaten: (s) => s,
  hitsLeft: (s) => 3 * s.cfg.hitsPerPhase - s.hits,
  maxHits: (s) => 3 * s.cfg.hitsPerPhase,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  // The dash shares the charge's picture, so it gets speed lines from its wind-up on (the charge gets none).
  speedLines: (s) => s.move === "dash" && (s.mode === "windup" || s.mode === "dash"),
  flight: (s): BossFlight | null =>
    s.phase !== 3 || s.mode === "defeated" ? null : { thrust: THRUSTING.indexOf(s.mode) >= 0, upsideDown: s.mode === "dive" || (s.mode === "dizzy" && s.stuck), mark: s.mode === "diveAim" || s.mode === "dive" },
  texture(s) {
    const A = SKY_REX_ART;
    if (s.mode === "dizzy") return A.dizzy;
    if (s.mode === "hurt" || s.mode === "fall") return A.hurt;
    if (s.mode === "aim" || s.mode === "bombAim") return A.fire;
    if (s.mode === "windup" || s.mode === "charge" || s.mode === "dash" || s.mode === "bombRun" || s.mode === "diveAim" || s.mode === "dive") return A.dash;
    return A.idle;
  },
};
