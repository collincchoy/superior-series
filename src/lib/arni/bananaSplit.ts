/**
 * Banana Split, World 3's boss (Arni 2 preview only): a giant frozen banana
 * on a frozen lake. It slides at Arni across the ice and only stops by
 * crashing into a wall, which leaves it dizzy. Hit it then and it splits
 * into two halves that hop at Arni from both sides; each wobbles where it
 * lands, open to a hit. Knock both down and it joins back together, faster.
 * The lake is mostly solid ice, with two thin-ice patches that break under
 * Arni (not under the boss) and freeze over again. Two ledges above it clear
 * the banana's head: somewhere to dodge a slide from above.
 *
 * Ice breath (Milestone 7.6): a puff on a half that has landed freezes it into
 * a block. It stays where it is, harmless, a step Arni can stand on, until it
 * thaws; a hit (the whip, a ground pound, fire) takes it down like a stomp.
 * From round 2 the lake itself changes (lakeRound.ts).
 *
 * Curling: the whip kicks a frozen half sliding across the lake instead. If
 * it reaches the other half (low enough to meet it) both go down at once; if
 * it reaches the arena's wall first it shatters and only it goes down. And a
 * puff at the banana mid-slide freezes it to the lake: it stops, dizzy, right
 * there (no wall crash, so no icicles).
 */
import type { BossAction, BossDef, BossPart, BossSense } from "./bossDef.js";
import { clampDifficulty, pushOf, tuningOf, type BossTuning, type TuningInput } from "./bossTuning.js";
import { FREEZE } from "./iceBreath.js";
import { PEAKS_ART } from "./peaksArt.js";

export const SPLIT = {
  introMs: 1200,
  /** The windows below are today's; `splitWindows` tightens them past difficulty 10 or in hard mode. */
  dizzyMs: 2400,
  rejoinMs: 900,
  /** Sliding speed (px/s) at difficulty 0, plus this much per difficulty. */
  baseSpeed: 240,
  speedPerDifficulty: 12,
  /** Each round after a rejoin is this much faster (slides and hops). */
  speedUp: 1.3,
  hopMs: 700,
  hopHeight: 90,
  /** The halves land this far either side of Arni. */
  flankPx: 100,
  wobbleMs: 1100,
  half: { width: 96, height: 160 },
  /** A kicked half's slide (px/s), and how fast it drops off a ledge (px/s). */
  kickSpeed: 640,
  kickFall: 600,
} as const;

export interface SplitWindows {
  dizzyMs: number;
  wobbleMs: number;
  hopMs: number;
}

/**
 * The windows for a fight, by `pushOf` (0 today, up to 8): dizzy 2400 - 100/push (min 1600),
 * a half's wobble 1100 - 40/push (min 800), a hop 700 - 12/push (min 600).
 */
export function splitWindows(tuning: TuningInput): SplitWindows {
  const p = pushOf(tuningOf(tuning), 0, false);
  return {
    dizzyMs: Math.max(1600, SPLIT.dizzyMs - 100 * p),
    wobbleMs: Math.max(800, SPLIT.wobbleMs - 40 * p),
    hopMs: Math.max(600, SPLIT.hopMs - 12 * p),
  };
}

/** Sliding speed (px/s): 240 + 12 per difficulty, the difficulty capped at 15 (420). */
export function splitSpeed(t: BossTuning): number {
  return SPLIT.baseSpeed + SPLIT.speedPerDifficulty * clampDifficulty(t.difficulty, 0, false);
}

/** Arni counts as standing on a ledge when he's within this much of its height. */
const LEDGE_SLACK_PX = 24;

type Mode = "intro" | "slide" | "dizzy" | "split" | "rejoin" | "defeated";

interface Half {
  dx: number;
  /** Where this hop started and lands (relative to the boss's middle). */
  from: number;
  to: number;
  /** How far up the half stands now, and where this hop started and lands (px; a ledge is up). */
  rise: number;
  fromRise: number;
  toRise: number;
  phase: "hop" | "wobble" | "frozen" | "kicked";
  /** Kicked: the way it slides. */
  kickDir?: 1 | -1;
  t: number;
  down: boolean;
  /** How long this half stays frozen (ms), once it is. */
  freezeMs?: number;
}

export interface SplitState {
  mode: Mode;
  t: number;
  facing: 1 | -1;
  round: number;
  rounds: number;
  speed: number;
  /** 1 in the first round, faster after each rejoin. */
  pace: number;
  /** This fight's windows (see splitWindows). */
  win: SplitWindows;
  halves: Half[];
  /** Dizzy because ice breath froze him mid-slide (drawn as ice). */
  iced?: boolean;
}

const toward = (dx: number): 1 | -1 => (dx < 0 ? -1 : 1);

/**
 * Where a half lands, `side` of Arni. When Arni stands on a ledge it lands on
 * that ledge (as near its side of him as the ledge reaches); otherwise on the lake.
 */
function landing(side: -1 | 1, sense: BossSense): { to: number; rise: number } {
  const target = sense.arniDx + side * SPLIT.flankPx;
  const ledgeAt = sense.ledgeAt;
  if (!ledgeAt) return { to: target, rise: 0 };
  const arniRise = ledgeAt(sense.arniDx);
  if (arniRise <= 0 || -sense.arniDy < arniRise - LEDGE_SLACK_PX) return { to: target, rise: 0 };
  let x = target;
  for (let i = 0; i < 60 && ledgeAt(x) <= 0 && x !== sense.arniDx; i++) x = side > 0 ? Math.max(sense.arniDx, x - 16) : Math.min(sense.arniDx, x + 16);
  return { to: x, rise: ledgeAt(x) };
}

function newHop(h: Half, side: -1 | 1, sense: BossSense): Half {
  const { to, rise } = landing(side, sense);
  return { ...h, from: h.dx, to, fromRise: h.rise, toRise: rise, phase: "hop", t: 0 };
}

/** How far a kicked half slides before it shatters when the arena's walls aren't known. */
const KICK_MAX_PX = 1400;

/** A kicked half slides on; it knocks the other half down with it if it meets it low, or shatters at the wall. */
function stepKicked(halves: Half[], i: number, s: SplitState, sense: BossSense, dtMs: number, events: string[]): Half[] {
  const h = halves[i];
  const dir = h.kickDir ?? 1;
  const dx = h.dx + (dir * SPLIT.kickSpeed * dtMs) / 1000;
  // It stays on a ledge it slides along and drops off its end; a ledge overhead it just slides under.
  const ledge = sense.ledgeAt ? sense.ledgeAt(dx) : 0;
  const floor = ledge > 0 && ledge <= h.rise + 4 ? ledge : 0;
  const rise = Math.max(floor, h.rise - (SPLIT.kickFall * dtMs) / 1000);
  const moved = { ...h, dx, rise, t: h.t + dtMs };
  const hopMs = s.win.hopMs / s.pace;
  const hit = halves.findIndex((o, j) => {
    if (j === i || o.down) return false;
    // A half standing (even on the lake under a ledge it slides along) is in the way; one high in a hop goes over it.
    const oy = hopY(o, s.pace, hopMs);
    const reach = o.phase === "hop" ? SPLIT.half.height / 2 : SPLIT.half.height * 0.9;
    return Math.abs(o.dx - dx) < SPLIT.half.width * 0.8 && Math.abs(oy - -rise) < reach;
  });
  if (hit >= 0) {
    events.push("curl");
    return halves.map((o, j) => (j === i ? { ...moved, down: true, phase: "wobble" as const, kickDir: undefined } : j === hit ? { ...o, down: true, phase: "wobble" as const, freezeMs: undefined } : o));
  }
  const b = sense.partBounds ?? { left: -KICK_MAX_PX, right: KICK_MAX_PX };
  if (dx <= b.left || dx >= b.right) {
    events.push("curlWall");
    const stop = Math.min(b.right, Math.max(b.left, dx));
    return halves.map((o, j) => (j === i ? { ...moved, dx: stop, down: true, phase: "wobble" as const, kickDir: undefined } : o));
  }
  return halves.map((o, j) => (j === i ? moved : o));
}

/** Every half down: he joins back together for the next round, or that was his last. */
function afterDowns(s: SplitState): SplitState {
  if (s.mode !== "split" || s.halves.length === 0 || s.halves.some((h) => !h.down)) return s;
  if (s.round + 1 >= s.rounds) return { ...s, mode: "defeated", t: 0 };
  return { ...s, mode: "rejoin", t: 0 };
}

function stepHalves(s: SplitState, sense: BossSense, dtMs: number, actions: BossAction[], events: string[]): Half[] {
  const hopMs = s.win.hopMs / s.pace;
  const wobbleMs = s.win.wobbleMs / s.pace;
  let halves = s.halves;
  for (let i = 0; i < halves.length; i++) if (!halves[i].down && halves[i].phase === "kicked") halves = stepKicked(halves, i, s, sense, dtMs, events);
  return halves.map((h, i) => {
    if (h.down || h.phase === "kicked") return h;
    if (h.phase === "frozen") {
      // A block of ice: it stays put until it thaws, then wobbles again.
      const left = h.t + dtMs;
      if (left < (h.freezeMs ?? FREEZE.ms)) return { ...h, t: left };
      events.push("thaw");
      return { ...h, phase: "wobble", t: 0, freezeMs: undefined };
    }
    // A hop that hasn't left the ground yet takes aim at Arni as he is now.
    if (h.phase === "hop" && h.t === 0) h = newHop(h, i === 0 ? -1 : 1, sense);
    const t = h.t + dtMs;
    if (h.phase === "hop") {
      const p = Math.min(1, t / hopMs);
      const dx = h.from + (h.to - h.from) * p;
      const rise = h.fromRise + (h.toRise - h.fromRise) * p;
      if (p < 1) return { ...h, t, dx, rise };
      events.push("land");
      return { ...h, dx, rise: h.toRise, phase: "wobble", t: 0 };
    }
    if (t < wobbleMs) return { ...h, t };
    return newHop({ ...h, t: 0 }, i === 0 ? -1 : 1, sense);
  });
}

function hopY(h: Half, pace: number, hopMs: number): number {
  if (h.phase !== "hop" || h.down) return 0 - h.rise;
  return 0 - h.rise - Math.sin(Math.PI * Math.min(1, h.t / (hopMs / pace))) * (SPLIT.hopHeight + Math.abs(h.toRise - h.fromRise) / 3);
}

export const BANANA_SPLIT: BossDef<SplitState> & Required<Pick<BossDef<SplitState>, "parts" | "hitPart" | "freezePart" | "round">> = {
  id: "bananaSplit",
  staysInArena: true,
  icyLake: true,
  width: 150,
  height: 184,
  defeatedTexture: PEAKS_ART.bananaSplit,
  initial: (tuning) => {
    const t = tuningOf(tuning);
    return {
      mode: "intro",
      t: 0,
      facing: -1,
      round: 0,
      rounds: t.difficulty >= 8 ? 3 : 2,
      speed: splitSpeed(t),
      pace: 1,
      win: splitWindows(t),
      halves: [],
    };
  },
  step(s, sense, dtMs) {
    const t = s.t + dtMs;
    const actions: BossAction[] = [];
    const events: string[] = [];
    const out = (state: SplitState, vx = 0) => ({ state, vx, jump: 0, actions, events });
    switch (s.mode) {
      case "intro":
        if (t < SPLIT.introMs) return out({ ...s, t });
        events.push("slide");
        return out({ ...s, mode: "slide", t: 0, facing: toward(sense.arniDx) });
      case "slide":
        if (sense.wallAhead) {
          events.push("crash");
          return out({ ...s, mode: "dizzy", t: 0 });
        }
        return out({ ...s, t }, s.facing * s.speed * s.pace);
      case "dizzy":
        if (t < s.win.dizzyMs) return out({ ...s, t });
        events.push("slide");
        return out({ ...s, mode: "slide", t: 0, iced: false, facing: toward(sense.arniDx) });
      case "split":
        return out(afterDowns({ ...s, t, halves: stepHalves(s, sense, dtMs, actions, events) }));
      case "rejoin": {
        if (t >= SPLIT.rejoinMs) {
          events.push("slide");
          return out({ ...s, mode: "slide", t: 0, halves: [], round: s.round + 1, pace: s.pace * SPLIT.speedUp, facing: toward(sense.arniDx) });
        }
        // The halves slide back to the middle.
        const keep = 1 - Math.min(1, dtMs / Math.max(1, SPLIT.rejoinMs - s.t));
        const halves = s.halves.map((h) => ({ ...h, dx: h.dx * keep, rise: h.rise * keep }));
        return out({ ...s, t, halves });
      }
      default:
        return out(s);
    }
  },
  hit(s) {
    if (s.mode !== "dizzy") return { state: s, result: "immune" };
    // The first hop takes aim on its first step, when Arni's whereabouts are known.
    const still: Half = { dx: 0, from: 0, to: 0, rise: 0, fromRise: 0, toRise: 0, phase: "hop", t: 0, down: false };
    const halves = [still, still];
    return { state: { ...s, mode: "split", t: 0, halves, iced: false }, result: "hit" };
  },
  parts(s) {
    if (s.mode !== "split" && s.mode !== "rejoin") return [];
    return s.halves.map(
      (h, i): BossPart => ({
        dx: h.dx,
        dy: hopY(h, s.pace, s.win.hopMs),
        width: SPLIT.half.width,
        height: SPLIT.half.height,
        texture: i === 0 ? PEAKS_ART.bananaSplitLeft : PEAKS_ART.bananaSplitRight,
        down: h.down,
        vulnerable: s.mode === "split" && !h.down && h.phase !== "hop" && h.phase !== "kicked",
        harmless: s.mode === "rejoin" || h.down || h.phase !== "hop",
        ...(h.phase === "frozen" && !h.down ? { frozen: true, frozenLeftMs: (h.freezeMs ?? FREEZE.ms) - h.t } : {}),
        ...(h.phase === "kicked" && !h.down ? { frozen: true, sliding: true } : {}),
      }),
    );
  },
  hitPart(s, i) {
    const h = s.halves[i];
    if (s.mode !== "split" || !h || h.down || h.phase === "hop" || h.phase === "kicked") return { state: s, result: "immune" };
    const halves = s.halves.map((x, j) => (j === i ? { ...x, down: true, phase: "wobble" as const, freezeMs: undefined } : x));
    const state = afterDowns({ ...s, halves });
    return { state, result: state.mode === "defeated" ? "defeated" : "hit" };
  },
  kickPart(s, i, dir) {
    const h = s.halves[i];
    if (s.mode !== "split" || !h || h.down || h.phase !== "frozen") return { state: s, result: "immune" };
    const halves = s.halves.map((x, j) => (j === i ? { ...x, phase: "kicked" as const, kickDir: dir, t: 0, freezeMs: undefined } : x));
    return { state: { ...s, halves }, result: "kicked" };
  },
  freeze(s) {
    if (s.mode !== "slide") return { state: s, result: "immune" };
    return { state: { ...s, mode: "dizzy", t: 0, iced: true }, result: "frozen" };
  },
  frozen: (s) => s.mode === "dizzy" && s.iced === true,
  freezePart(s, i, ms = FREEZE.ms) {
    const h = s.halves[i];
    if (s.mode !== "split" || !h || h.down || h.phase !== "wobble") return { state: s, result: "immune" };
    const halves = s.halves.map((x, j) => (j === i ? { ...x, phase: "frozen" as const, t: 0, freezeMs: ms } : x));
    return { state: { ...s, halves }, result: "frozen" };
  },
  round: (s) => s.round,
  vulnerable: (s) => s.mode === "dizzy",
  harmless: (s) => s.mode !== "slide",
  defeated: (s) => s.mode === "defeated",
  waitingForGuards: () => false,
  guardsBeaten: (s) => s,
  hitsLeft(s) {
    const later = Math.max(0, s.rounds - s.round - 1) * 3;
    if (s.mode === "defeated") return 0;
    if (s.mode === "split") return later + s.halves.filter((h) => !h.down).length;
    if (s.mode === "rejoin") return later;
    return later + 3;
  },
  maxHits: (s) => s.rounds * 3,
  facing: (s) => s.facing,
  mode: (s) => s.mode,
  texture: () => PEAKS_ART.bananaSplit,
};

