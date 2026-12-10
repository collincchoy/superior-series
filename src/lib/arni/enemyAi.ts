/**
 * Rex's banana minions — one small state machine per ripeness.
 * Pure: the scene supplies senses (walls, ledges, where Arni is) and
 * applies the returned velocity, projectiles and goo.
 */
import { TILE_SIZE as T } from "./constants.js";

export type MinionKind =
  | "bunchling"
  | "peelback"
  | "bruiser"
  | "spotter"
  | "mush"
  | "miniMush"
  | "crownie"
  // World 3 (Arni 2 preview only)
  | "frostling" // a frozen bunchling: slides across ice and can't stop
  | "snowpeel" // a spotter that lobs snowballs
  // Goat Keep (Arni 2 preview only)
  | "billyRam" // paws, then charges; only hurt while stunned against a wall
  | "screamer" // screams shockwave rings that shove Arni
  | "fainter" // startled, it faints stiff: a platform for a few seconds
  | "kid" // tiny, hops in herds
  // World 4, the Lagoon (Arni 2 preview only)
  | "peelShark" // swims, telegraphs, lunges; flops when the tide leaves it
  | "puffnana" // puffs up into spikes when Arni gets close
  // World 5, the Sky (Arni 2 preview only)
  | "bananacopter" // flies a sine-wave patrol on a propeller
  | "balloonBunch" // a bunchling floating under balloons; pop them and it drops (as a bunchling)
  // Captain Plantain's crew (Arni 2 preview only; a boss summon, never placed in a level)
  | "pirate"; // swings in on a rope, walks at Arni and slashes
export type Facing = 1 | -1;
export type AiMode =
  | "walk"
  | "panic" // bunchling
  | "windup" // peelback
  | "charge"
  | "dizzy"
  | "angry" // bruiser
  | "rage"
  | "sleep" // spotter
  | "awake"
  | "aim" // crownie: glowing, about to fire
  | "paw" // billy ram: the warning before a charge
  | "stunned" // billy ram: rammed a wall
  | "skid" // billy ram: braked at a ledge
  | "scream" // screamer
  | "stiff" // fainting goat: frozen in fright, about to topple
  | "fainted"
  | "lunge" // peel shark: the dash at Arni
  | "flop" // peel shark: stranded out of the water
  | "puffed" // puffnana: spikes out
  | "deflate" // puffnana: spikes going down again
  | "float"; // balloon bunch: hanging in the air

export const AI = {
  bunchling: { speed: 90, decideMs: 700, panicChance: 0.35, panicMs: 450 },
  peelback: {
    patrolSpeed: 70,
    chargeSpeed: 430,
    sightTiles: 7,
    sightDy: 48,
    windupMs: 380,
    chargeMaxMs: 1300,
    dizzyMs: 1000,
  },
  bruiser: { speed: 50, angryPauseMs: 500, angrySpeed: 120, rageMs: 2500 },
  spotter: { wakeTiles: 8, wakeDyTiles: 6, firstThrowMs: 600, throwEveryMs: 1800, sleepAfterMs: 2500 },
  /** Snowballs roll and grow, so they come less often than peels. */
  snowpeel: { wakeTiles: 8, wakeDyTiles: 6, firstThrowMs: 700, throwEveryMs: 2600, sleepAfterMs: 2500 },
  /** Ice speeds it up to a slide it can't stop; off the ice it slows back to a careful walk. */
  frostling: { walkSpeed: 60, slideSpeed: 320, slideAccel: 420, offIceDecel: 500 },
  mush: { speed: 45, gooSpacing: 40 },
  /** Charges right off ledges (lure him into a pit). Only a wall stuns him; a long charge skids out. */
  billyRam: {
    walkSpeed: 55,
    sightTiles: 8,
    sightDy: 48,
    pawMs: 700,
    chargeSpeed: 520,
    chargeMaxMs: 2200,
    stunMs: 1800,
    skidMs: 600,
  },
  /** Stands still; screams on a rhythm while Arni is near (rings: goats.ts SCREAM). */
  screamer: { wakeTiles: 6, wakeDyTiles: 3, windupMs: 650, screamMs: 600, screamEveryMs: 3000, sleepAfterMs: 2500 },
  /** After getting up it can't be startled for `getUpGraceMs` (so Arni on its back doesn't keep it down). */
  fainter: { walkSpeed: 35, stiffMs: 350, faintMs: 4000, wakeWarnMs: 900, getUpGraceMs: 800 },
  /** Kids in a row hop `waveStepMs` apart (goats.ts kidHopPhase), so a herd ripples. */
  kid: { speed: 85, hopEveryMs: 1000, hopVy: 520, waveStepMs: 160 },
  /**
   * A swimmer: sees Arni ahead in the water within `sightTiles` x `sightDyTiles`, telegraphs, then
   * lunges (a straight dash, tilted at most `maxTilt` of its speed up or down) and tires. Out of
   * the water (below `swimMin` submerged) it flops and hops, harmless, until the water returns.
   */
  peelShark: {
    swimSpeed: 70,
    sinkSpeed: 90,
    sightTiles: 7,
    sightDyTiles: 3,
    windupMs: 450,
    lungeSpeed: 420,
    maxTilt: 0.55,
    lungeMs: 700,
    tiredMs: 1000,
    swimMin: 0.5,
    flopHopMs: 800,
    flopHopVy: 300,
  },
  /** Puffs when Arni is within `triggerTiles` across and `triggerDyTiles` up or down; spiky only while `puffed`. */
  puffnana: { walkSpeed: 40, triggerTiles: 3, triggerDyTiles: 2, windupMs: 500, puffedMs: 2200, deflateMs: 500, restMs: 1500 },
  miniMush: { speed: 85 },
  /**
   * Captain Plantain's crew: walks straight at Arni (stopping at a deck's edge), and within `slashTiles` across
   * and `slashDyPx` up or down raises its sabre (`windupMs`, the telegraph), lunges (`slashSpeed` for `slashMs`)
   * and is winded (`recoverMs`) before it walks on. Its `phaseMs` (0–999) is its own pace: 85% to 115% of `speed`,
   * so two pirates never walk as one.
   */
  pirate: { speed: 95, paceSpread: 0.3, crowdGapPx: 48, crowdLookPx: 96, slashTiles: 2.2, slashDyPx: 72, windupMs: 420, slashSpeed: 360, slashMs: 280, recoverMs: 900 },
  /**
   * Flies a wave: `bobPx` up and down every `wavePeriodMs`, and back and forth `rangeTiles` either side of
   * where it was placed. `pull` (1/s) eases it back onto the wave if something shoves it off. It whirrs
   * every `whirrEveryMs`.
   */
  bananacopter: { speed: 80, rangeTiles: 4, bobPx: 36, wavePeriodMs: 1800, pull: 4, whirrEveryMs: 1100 },
  /** Hangs in place, bobbing `bobPx` gently every `wavePeriodMs`; `pull` (1/s) holds it to its spot. */
  balloonBunch: { bobPx: 10, wavePeriodMs: 2600, pull: 4 },
  crownie: {
    speed: 70,
    turnEveryMs: 2200,
    sightTiles: 8,
    sightDyTiles: 6,
    firstShotMs: 900,
    /** Telegraph: the crown glows and holds still this long before firing. */
    aimMs: 500,
    shootEveryMs: 2400,
    shotSpeed: 300,
  },
} as const;

export interface AiState {
  kind: MinionKind;
  facing: Facing;
  mode: AiMode;
  /** Time left in the current mode (or until the next decision). */
  timerMs: number;
  /** Spotter: time until next throw. */
  throwMs: number;
  /** Mush: distance crawled since the last goo blob. */
  gooDist: number;
  /** Frostling: its own sliding speed (it carries momentum). Peel shark: the lunge's. */
  vx: number;
  /** Peel shark: the lunge's vertical speed. */
  vy: number;
  /** Sky minions: how far through their bobbing wave they are (ms); the first one's starting point. */
  phaseMs: number;
}

export interface AiSense {
  grounded: boolean;
  wallAhead: boolean;
  /** A wall right behind too: boxed in (say, a one-tile pit). */
  wallBehind: boolean;
  groundAhead: boolean;
  /** Arni's position relative to this minion (px). dy < 0 means Arni is above. */
  arniDx: number;
  arniDy: number;
  /** Standing on ice (Frostling slides). */
  onIce?: boolean;
  /** Standing on brambles (a fainting goat grazes there: goats.ts grazesOn). */
  grazing?: boolean;
  /** Swimmers: how much of its own body is under water (0…1). Missing means none: dry. */
  submerged?: number;
  /** Swimmers: is the water still there one step ahead (the way it faces)? */
  waterAhead?: boolean;
  /** Swimmers: is Arni in the water? */
  arniInWater?: boolean;
  /** Pirates: the gap (px) to the nearest other pirate in front of it, if one is near (crew.ts crowdAhead). */
  crowdAhead?: number;
  /** Sky minions: how far (px) it is from the spot it was placed at (x right, y down). Missing means home. */
  homeDx?: number;
  homeDy?: number;
}

export type AiEvent =
  | "turn"
  | "panic"
  | "spotted"
  | "charge"
  | "dizzy"
  | "wake"
  | "sleep"
  | "throw"
  | "aim"
  | "fire"
  | "paw"
  | "stun"
  | "skid"
  | "scream"
  | "faint"
  | "getup"
  | "hop"
  | "strand" // a swimmer left out of the water
  | "refloat" // …and the water came back
  | "puff" // a puffnana's spikes come out
  | "deflate" // …and go down again
  | "whirr"; // a propeller turns over (the sound; the scene decides if it's near enough to hear)

export interface AiOutput {
  state: AiState;
  vx: number;
  /** Lob a peel at this offset (spotter). */
  throwAt: { dx: number; dy: number } | null;
  /** Shoot a straight fireball at this offset (crownie). */
  fireAt: { dx: number; dy: number } | null;
  dropGoo: boolean;
  /** Kid goats: jump up at this speed (px/s, 0 = no hop). */
  hopVy: number;
  /** Swimmers: vertical velocity to set (px/s, down is positive); other minions leave it to gravity. */
  vy?: number;
  events: AiEvent[];
}

const EPS = 1e-6;

/** `phaseMs`: kid goats wait this long before their first hop (see goats.ts kidHopPhase). */
export function initialAi(kind: MinionKind, facing: Facing = -1, phaseMs = 0): AiState {
  const mode: AiMode = kind === "spotter" || kind === "snowpeel" || kind === "screamer" ? "sleep" : kind === "balloonBunch" ? "float" : "walk";
  const timerMs =
    kind === "bunchling" ? AI.bunchling.decideMs : kind === "crownie" ? AI.crownie.turnEveryMs : kind === "kid" ? AI.kid.hopEveryMs / 2 + phaseMs : kind === "bananacopter" ? AI.bananacopter.whirrEveryMs : 0;
  const throwMs = kind === "crownie" ? AI.crownie.firstShotMs : 0;
  return { kind, facing, mode, timerMs, throwMs, gooDist: 0, vx: 0, vy: 0, phaseMs: kind === "bananacopter" || kind === "balloonBunch" || kind === "pirate" ? phaseMs : 0 };
}

/** React to being hit but not defeated. */
export function aiOnHit(s: AiState): AiState {
  if (s.kind === "bruiser") return { ...s, mode: "angry", timerMs: AI.bruiser.angryPauseMs };
  return s;
}

/** A fainting goat startled (landed near, whipped, roared at): it freezes stiff. Others don't care. */
export function aiStartle(s: AiState): AiState {
  if (s.kind !== "fainter" || s.mode !== "walk" || s.timerMs > EPS) return s;
  return { ...s, mode: "stiff", timerMs: AI.fainter.stiffMs };
}

export function splitOnDefeat(kind: MinionKind): MinionKind[] {
  return kind === "mush" ? ["miniMush", "miniMush"] : [];
}

/** Launch velocity so a projectile under gravity `g` lands at (dx, dy) after flightMs. */
export function lobVelocity(dx: number, dy: number, flightMs: number, g: number): { vx: number; vy: number } {
  const t = flightMs / 1000;
  return { vx: dx / t, vy: (dy - 0.5 * g * t * t) / t };
}

/**
 * A body on the wave `bobPx * sin(2π t / periodMs)` about its home height: the speed that traces it (its
 * slope), minus a pull back toward where it should be now, so a body knocked off the wave (or drifting from
 * frame rounding) settles back onto it. `homeDy` is how far below home it is (px).
 */
function waveVy(phaseMs: number, bobPx: number, periodMs: number, pull: number, homeDy: number): number {
  const w = (2 * Math.PI) / periodMs;
  return bobPx * w * 1000 * Math.cos(w * phaseMs) - (homeDy - bobPx * Math.sin(w * phaseMs)) * pull;
}

export function stepAi(prev: AiState, sense: AiSense, dtMs: number, rand: () => number = Math.random): AiOutput {
  const s: AiState = { ...prev, timerMs: prev.timerMs - dtMs };
  const out: AiOutput = { state: s, vx: 0, throwAt: null, fireAt: null, dropGoo: false, hopVy: 0, events: [] };
  const turn = () => {
    s.facing = (s.facing * -1) as Facing;
    out.events.push("turn");
  };
  /** Patrol helper: turn at walls (and optionally ledges), then walk. */
  const patrol = (speed: number, turnAtLedges: boolean) => {
    // Boxed in: turning would only face the other wall, every frame. Wait instead.
    if (sense.grounded && sense.wallAhead && sense.wallBehind) return;
    if (sense.grounded && (sense.wallAhead || (turnAtLedges && !sense.groundAhead))) turn();
    out.vx = s.facing * speed;
  };

  switch (s.kind) {
    case "bunchling": {
      const A = AI.bunchling;
      if (s.mode === "panic") {
        if (s.timerMs <= EPS) {
          s.mode = "walk";
          s.timerMs = A.decideMs;
        }
        if (s.mode === "panic") break;
      }
      if (s.timerMs <= EPS) {
        s.timerMs = A.decideMs;
        if (rand() < A.panicChance) {
          s.mode = "panic";
          s.timerMs = A.panicMs;
          if (rand() < 0.5) s.facing = (s.facing * -1) as Facing;
          out.events.push("panic");
          break;
        }
      }
      // Too jittery to notice ledges — happily runs right off them.
      patrol(A.speed, false);
      break;
    }

    case "peelback": {
      const A = AI.peelback;
      if (s.mode === "walk") {
        const ahead = Math.sign(sense.arniDx) === s.facing && Math.abs(sense.arniDx) <= A.sightTiles * T;
        if (ahead && Math.abs(sense.arniDy) <= A.sightDy) {
          s.mode = "windup";
          s.timerMs = A.windupMs;
          out.events.push("spotted");
          break;
        }
        patrol(A.patrolSpeed, true);
      } else if (s.mode === "windup") {
        if (s.timerMs <= EPS) {
          s.mode = "charge";
          s.timerMs = A.chargeMaxMs;
          out.events.push("charge");
          out.vx = s.facing * A.chargeSpeed;
        }
      } else if (s.mode === "charge") {
        if (s.timerMs <= EPS || sense.wallAhead || (sense.grounded && !sense.groundAhead)) {
          s.mode = "dizzy";
          s.timerMs = A.dizzyMs;
          out.events.push("dizzy");
        } else {
          out.vx = s.facing * A.chargeSpeed;
        }
      } else if (s.mode === "dizzy" && s.timerMs <= EPS) {
        s.mode = "walk";
        patrol(A.patrolSpeed, true);
      }
      break;
    }

    case "bruiser": {
      const A = AI.bruiser;
      if (s.mode === "angry") {
        if (s.timerMs > EPS) break;
        s.mode = "rage";
        s.timerMs = A.rageMs;
      }
      if (s.mode === "rage" && s.timerMs <= EPS) s.mode = "walk";
      patrol(s.mode === "rage" ? A.angrySpeed : A.speed, true);
      break;
    }

    case "spotter":
    case "snowpeel": {
      const A = s.kind === "snowpeel" ? AI.snowpeel : AI.spotter;
      const near = Math.abs(sense.arniDx) <= A.wakeTiles * T && Math.abs(sense.arniDy) <= A.wakeDyTiles * T;
      if (s.mode === "sleep") {
        if (near) {
          s.mode = "awake";
          s.throwMs = A.firstThrowMs;
          s.timerMs = A.sleepAfterMs;
          if (sense.arniDx !== 0) s.facing = Math.sign(sense.arniDx) as Facing;
          out.events.push("wake");
        }
        break;
      }
      if (near) {
        s.timerMs = A.sleepAfterMs;
        if (sense.arniDx !== 0) s.facing = Math.sign(sense.arniDx) as Facing;
        s.throwMs -= dtMs;
        if (s.throwMs <= EPS) {
          s.throwMs = A.throwEveryMs;
          out.throwAt = { dx: sense.arniDx, dy: sense.arniDy };
          out.events.push("throw");
        }
      } else if (s.timerMs <= EPS) {
        s.mode = "sleep";
        out.events.push("sleep");
      }
      break;
    }

    case "mush": {
      const A = AI.mush;
      patrol(A.speed, true);
      if (sense.grounded) {
        s.gooDist += (Math.abs(out.vx) * dtMs) / 1000;
        if (s.gooDist >= A.gooSpacing - EPS) {
          s.gooDist -= A.gooSpacing;
          out.dropGoo = true;
        }
      }
      break;
    }

    case "miniMush":
      patrol(AI.miniMush.speed, true);
      break;

    case "pirate": {
      const A = AI.pirate;
      if (s.mode === "walk") {
        if (Math.abs(sense.arniDx) > 12) s.facing = Math.sign(sense.arniDx) as Facing;
        if (Math.abs(sense.arniDx) <= A.slashTiles * T && Math.abs(sense.arniDy) <= A.slashDyPx) {
          s.mode = "windup";
          s.timerMs = A.windupMs;
          out.events.push("spotted");
          break;
        }
        // Never walks off the deck into the hold, or into a wall.
        if (sense.grounded && (sense.wallAhead || !sense.groundAhead)) break;
        // Queues behind a pirate in front instead of walking into it, so two never draw as one.
        if (sense.crowdAhead !== undefined && sense.crowdAhead < A.crowdGapPx) break;
        out.vx = s.facing * A.speed * (1 - A.paceSpread / 2 + (A.paceSpread * Math.min(999, Math.max(0, s.phaseMs))) / 999);
      } else if (s.mode === "windup") {
        if (s.timerMs <= EPS) {
          s.mode = "charge";
          s.timerMs = A.slashMs;
          out.events.push("charge");
          out.vx = s.facing * A.slashSpeed;
        }
      } else if (s.mode === "charge") {
        if (s.timerMs <= EPS || sense.wallAhead || (sense.grounded && !sense.groundAhead)) {
          s.mode = "dizzy";
          s.timerMs = A.recoverMs;
          out.events.push("dizzy");
        } else {
          out.vx = s.facing * A.slashSpeed;
        }
      } else if (s.mode === "dizzy" && s.timerMs <= EPS) {
        s.mode = "walk";
      }
      break;
    }

    case "peelShark": {
      const A = AI.peelShark;
      const sub = sense.submerged ?? 0;
      if (sub < A.swimMin) {
        // Stranded: flops on the sand until the water comes back.
        if (s.mode !== "flop") {
          s.mode = "flop";
          s.timerMs = A.flopHopMs;
          out.events.push("strand");
        }
        if (sense.grounded && s.timerMs <= EPS) {
          s.timerMs = A.flopHopMs;
          out.hopVy = A.flopHopVy;
          out.events.push("hop");
        }
        break;
      }
      if (s.mode === "flop") {
        s.mode = "walk";
        out.events.push("refloat");
      }
      // Stays under the surface: drifting up through it, it sinks back.
      const keepUnder = sub < 0.999 ? A.sinkSpeed : 0;
      out.vy = keepUnder;
      if (s.mode === "walk") {
        const ahead = Math.sign(sense.arniDx) === s.facing && Math.abs(sense.arniDx) <= A.sightTiles * T;
        if (ahead && Math.abs(sense.arniDy) <= A.sightDyTiles * T && sense.arniInWater) {
          s.mode = "windup";
          s.timerMs = A.windupMs;
          out.events.push("spotted");
          break;
        }
        if (sense.wallAhead || sense.waterAhead === false) turn();
        out.vx = s.facing * A.swimSpeed;
      } else if (s.mode === "windup") {
        if (sense.arniDx !== 0) s.facing = Math.sign(sense.arniDx) as Facing;
        if (s.timerMs <= EPS) {
          // Aim once, here: the dash is a straight line, tilted by at most maxTilt.
          const len = Math.hypot(sense.arniDx, sense.arniDy) || 1;
          const uy = Math.max(-A.maxTilt, Math.min(A.maxTilt, sense.arniDy / len));
          const ux = s.facing * Math.sqrt(1 - uy * uy);
          s.vx = ux * A.lungeSpeed;
          s.vy = uy * A.lungeSpeed;
          s.mode = "lunge";
          s.timerMs = A.lungeMs;
          out.events.push("charge");
          out.vx = s.vx;
          out.vy = keepUnder || (s.vy < 0 && sub < 0.999 ? 0 : s.vy);
        }
      } else if (s.mode === "lunge") {
        if (s.timerMs <= EPS || sense.wallAhead || sense.waterAhead === false) {
          s.mode = "dizzy";
          s.timerMs = A.tiredMs;
          s.vx = 0;
          s.vy = 0;
          out.events.push("dizzy");
        } else {
          out.vx = s.vx;
          // Never up through the surface: slide along under it.
          out.vy = s.vy < 0 && sub < 0.999 ? 0 : s.vy;
        }
      } else if (s.mode === "dizzy" && s.timerMs <= EPS) {
        s.mode = "walk";
      }
      break;
    }

    case "puffnana": {
      const A = AI.puffnana;
      if (s.mode === "walk") {
        s.throwMs -= dtMs;
        const near = Math.abs(sense.arniDx) <= A.triggerTiles * T && Math.abs(sense.arniDy) <= A.triggerDyTiles * T;
        if (near && s.throwMs <= EPS) {
          s.mode = "windup";
          s.timerMs = A.windupMs;
          out.events.push("aim");
          break;
        }
        patrol(A.walkSpeed, true);
      } else if (s.mode === "windup") {
        if (s.timerMs <= EPS) {
          s.mode = "puffed";
          s.timerMs = A.puffedMs;
          out.events.push("puff");
        }
      } else if (s.mode === "puffed") {
        if (s.timerMs <= EPS) {
          s.mode = "deflate";
          s.timerMs = A.deflateMs;
          out.events.push("deflate");
        }
      } else if (s.mode === "deflate" && s.timerMs <= EPS) {
        s.mode = "walk";
        s.throwMs = A.restMs;
      }
      break;
    }

    case "bananacopter": {
      // Flies: a sine wave up and down while it patrols back and forth. Ignores gravity, Arni and ledges.
      const A = AI.bananacopter;
      s.phaseMs += dtMs;
      out.vy = waveVy(s.phaseMs, A.bobPx, A.wavePeriodMs, A.pull, sense.homeDy ?? 0);
      const dx = sense.homeDx ?? 0;
      if (sense.wallAhead && sense.wallBehind) break; // boxed in: wait
      if (sense.wallAhead || (s.facing > 0 && dx >= A.rangeTiles * T) || (s.facing < 0 && dx <= -A.rangeTiles * T)) turn();
      out.vx = s.facing * A.speed;
      if (s.timerMs <= EPS) {
        s.timerMs = A.whirrEveryMs;
        out.events.push("whirr");
      }
      break;
    }

    case "balloonBunch": {
      // Hangs under its balloons: bobs gently on the spot and is held there.
      const A = AI.balloonBunch;
      s.phaseMs += dtMs;
      out.vy = waveVy(s.phaseMs, A.bobPx, A.wavePeriodMs, A.pull, sense.homeDy ?? 0);
      out.vx = -(sense.homeDx ?? 0) * A.pull;
      break;
    }

    case "frostling": {
      const A = AI.frostling;
      const dt = dtMs / 1000;
      const toward = (target: number, rate: number) =>
        (s.vx = s.vx < target ? Math.min(target, s.vx + rate * dt) : Math.max(target, s.vx - rate * dt));
      if (sense.grounded && sense.onIce) {
        // Can't stop: ignores ledges, and only a wall turns it round (with a bounce).
        if (sense.wallAhead && !sense.wallBehind) {
          turn();
          s.vx = s.facing * Math.abs(s.vx) * 0.5;
        }
        toward(s.facing * A.slideSpeed, A.slideAccel);
      } else {
        if (sense.grounded && !(sense.wallAhead && sense.wallBehind) && (sense.wallAhead || !sense.groundAhead)) {
          turn();
          s.vx = s.facing * Math.min(Math.abs(s.vx), A.walkSpeed);
        }
        toward(s.facing * A.walkSpeed, A.offIceDecel);
      }
      out.vx = s.vx;
      break;
    }

    case "billyRam": {
      const A = AI.billyRam;
      if (s.mode === "walk") {
        const ahead = Math.sign(sense.arniDx) === s.facing && Math.abs(sense.arniDx) <= A.sightTiles * T;
        if (ahead && Math.abs(sense.arniDy) <= A.sightDy && sense.grounded) {
          s.mode = "paw";
          s.timerMs = A.pawMs;
          out.events.push("paw");
          break;
        }
        patrol(A.walkSpeed, true);
      } else if (s.mode === "paw") {
        if (s.timerMs <= EPS) {
          s.mode = "charge";
          s.timerMs = A.chargeMaxMs;
          out.events.push("charge");
          out.vx = s.facing * A.chargeSpeed;
        }
      } else if (s.mode === "charge") {
        if (sense.wallAhead) {
          s.mode = "stunned";
          s.timerMs = A.stunMs;
          out.events.push("stun");
        } else if (s.timerMs <= EPS && sense.grounded) {
          s.mode = "skid";
          s.timerMs = A.skidMs;
          out.events.push("skid");
        } else {
          out.vx = s.facing * A.chargeSpeed;
        }
      } else if (s.timerMs <= EPS) {
        // Stunned or skidded: back to a walk (patrol turns him away from the wall).
        s.mode = "walk";
        patrol(A.walkSpeed, true);
      }
      break;
    }

    case "screamer": {
      const A = AI.screamer;
      const near = Math.abs(sense.arniDx) <= A.wakeTiles * T && Math.abs(sense.arniDy) <= A.wakeDyTiles * T;
      if (near && sense.arniDx !== 0 && s.mode !== "scream") s.facing = Math.sign(sense.arniDx) as Facing;
      if (s.mode === "sleep") {
        if (near) {
          s.mode = "windup";
          s.timerMs = A.windupMs;
          out.events.push("spotted");
        }
      } else if (s.mode === "windup") {
        if (s.timerMs <= EPS) {
          s.mode = "scream";
          s.timerMs = A.screamMs;
          s.throwMs = A.screamEveryMs - A.windupMs;
          out.events.push("scream");
        }
      } else {
        // Screaming, or catching its breath ("awake") before the next one.
        s.throwMs -= dtMs;
        if (s.mode === "scream" && s.timerMs <= EPS) {
          s.mode = "awake";
          s.timerMs = A.sleepAfterMs;
        }
        if (s.mode === "awake") {
          if (near) s.timerMs = A.sleepAfterMs;
          if (near && s.throwMs <= EPS) {
            s.mode = "windup";
            s.timerMs = A.windupMs;
          } else if (!near && s.timerMs <= EPS) {
            s.mode = "sleep";
            out.events.push("sleep");
          }
        }
      }
      break;
    }

    case "fainter": {
      const A = AI.fainter;
      if (s.mode === "stiff") {
        if (s.timerMs <= EPS) {
          s.mode = "fainted";
          s.timerMs = A.faintMs;
          out.events.push("faint");
        }
      } else if (s.mode === "fainted") {
        if (s.timerMs <= EPS) {
          s.mode = "walk";
          s.timerMs = A.getUpGraceMs;
          out.events.push("getup");
        }
      } else if (!sense.grazing) {
        patrol(A.walkSpeed, true);
      }
      break;
    }

    case "kid": {
      const A = AI.kid;
      patrol(A.speed, true);
      if (sense.grounded && s.timerMs <= EPS) {
        s.timerMs = A.hopEveryMs;
        out.hopVy = A.hopVy;
        out.events.push("hop");
      }
      break;
    }

    case "crownie": {
      // Flies: hovers back and forth, and when Arni is near, glows then fires.
      const A = AI.crownie;
      if (s.mode === "aim") {
        if (s.timerMs <= EPS) {
          out.fireAt = { dx: sense.arniDx, dy: sense.arniDy };
          out.events.push("fire");
          s.mode = "walk";
          s.timerMs = A.turnEveryMs;
          s.throwMs = A.shootEveryMs;
        }
        break;
      }
      if (sense.wallAhead || s.timerMs <= EPS) {
        turn();
        s.timerMs = A.turnEveryMs;
      }
      out.vx = s.facing * A.speed;
      const inSight = Math.abs(sense.arniDx) <= A.sightTiles * T && Math.abs(sense.arniDy) <= A.sightDyTiles * T;
      if (inSight) {
        s.throwMs -= dtMs;
        if (s.throwMs <= EPS) {
          s.mode = "aim";
          s.timerMs = A.aimMs;
          if (sense.arniDx !== 0) s.facing = Math.sign(sense.arniDx) as Facing;
          out.vx = 0;
          out.events.push("aim");
        }
      }
      break;
    }
  }
  return out;
}
