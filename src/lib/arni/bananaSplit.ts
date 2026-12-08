/**
 * Banana Split, World 3's boss (Arni 2 preview only): a giant frozen banana
 * on a frozen lake. It slides at Arni across the ice and only stops by
 * crashing into a wall, which leaves it dizzy. Hit it then and it splits
 * into two halves that hop at Arni from both sides; each wobbles where it
 * lands, open to a hit. Knock both down and it joins back together, faster.
 * Every crash and landing cracks the lake (its holes stay: thin ice on a
 * boss's lake doesn't grow back).
 */
import type { BossAction, BossDef, BossPart, BossSense } from "./bossDef.js";
import { PEAKS_ART } from "./peaksArt.js";

export const SPLIT = {
  introMs: 1200,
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
} as const;

type Mode = "intro" | "slide" | "dizzy" | "split" | "rejoin" | "defeated";

interface Half {
  dx: number;
  /** Where this hop started and lands (relative to the boss's middle). */
  from: number;
  to: number;
  phase: "hop" | "wobble";
  t: number;
  down: boolean;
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
  halves: Half[];
}

const toward = (dx: number): 1 | -1 => (dx < 0 ? -1 : 1);

function newHop(h: Half, side: -1 | 1, arniDx: number): Half {
  return { ...h, from: h.dx, to: arniDx + side * SPLIT.flankPx, phase: "hop", t: 0 };
}

function stepHalves(s: SplitState, sense: BossSense, dtMs: number, actions: BossAction[], events: string[]): Half[] {
  const hopMs = SPLIT.hopMs / s.pace;
  const wobbleMs = SPLIT.wobbleMs / s.pace;
  return s.halves.map((h, i) => {
    if (h.down) return h;
    const t = h.t + dtMs;
    if (h.phase === "hop") {
      const p = Math.min(1, t / hopMs);
      const dx = h.from + (h.to - h.from) * p;
      if (p < 1) return { ...h, t, dx };
      actions.push({ kind: "crack", dx });
      events.push("land");
      return { ...h, dx, phase: "wobble", t: 0 };
    }
    if (t < wobbleMs) return { ...h, t };
    return newHop({ ...h, t: 0 }, i === 0 ? -1 : 1, sense.arniDx);
  });
}

function hopY(h: Half, pace: number): number {
  if (h.phase !== "hop" || h.down) return 0;
  return -Math.sin(Math.PI * Math.min(1, h.t / (SPLIT.hopMs / pace))) * SPLIT.hopHeight;
}

export const BANANA_SPLIT: BossDef<SplitState> & Required<Pick<BossDef<SplitState>, "parts" | "hitPart">> = {
  id: "bananaSplit",
  staysInArena: true,
  width: 150,
  height: 184,
  defeatedTexture: PEAKS_ART.bananaSplit,
  initial: (difficulty) => ({
    mode: "intro",
    t: 0,
    facing: -1,
    round: 0,
    rounds: difficulty >= 8 ? 3 : 2,
    speed: SPLIT.baseSpeed + SPLIT.speedPerDifficulty * difficulty,
    pace: 1,
    halves: [],
  }),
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
          actions.push({ kind: "crack", dx: 0 });
          return out({ ...s, mode: "dizzy", t: 0 });
        }
        return out({ ...s, t }, s.facing * s.speed * s.pace);
      case "dizzy":
        if (t < SPLIT.dizzyMs) return out({ ...s, t });
        events.push("slide");
        return out({ ...s, mode: "slide", t: 0, facing: toward(sense.arniDx) });
      case "split":
        return out({ ...s, t, halves: stepHalves(s, sense, dtMs, actions, events) });
      case "rejoin": {
        if (t >= SPLIT.rejoinMs) {
          events.push("slide");
          return out({ ...s, mode: "slide", t: 0, halves: [], round: s.round + 1, pace: s.pace * SPLIT.speedUp, facing: toward(sense.arniDx) });
        }
        // The halves slide back to the middle.
        const halves = s.halves.map((h) => ({ ...h, dx: h.dx * (1 - Math.min(1, dtMs / Math.max(1, SPLIT.rejoinMs - s.t))) }));
        return out({ ...s, t, halves });
      }
      default:
        return out(s);
    }
  },
  hit(s) {
    if (s.mode !== "dizzy") return { state: s, result: "immune" };
    const still: Half = { dx: 0, from: 0, to: 0, phase: "hop", t: 0, down: false };
    const halves = [newHop(still, -1, 0), newHop(still, 1, 0)];
    return { state: { ...s, mode: "split", t: 0, halves }, result: "hit" };
  },
  parts(s) {
    if (s.mode !== "split" && s.mode !== "rejoin") return [];
    return s.halves.map(
      (h, i): BossPart => ({
        dx: h.dx,
        dy: hopY(h, s.pace),
        width: SPLIT.half.width,
        height: SPLIT.half.height,
        texture: i === 0 ? PEAKS_ART.bananaSplitLeft : PEAKS_ART.bananaSplitRight,
        down: h.down,
        vulnerable: s.mode === "split" && !h.down && h.phase === "wobble",
        harmless: s.mode === "rejoin" || h.down || h.phase === "wobble",
      }),
    );
  },
  hitPart(s, i) {
    const h = s.halves[i];
    if (s.mode !== "split" || !h || h.down || h.phase !== "wobble") return { state: s, result: "immune" };
    const halves = s.halves.map((x, j) => (j === i ? { ...x, down: true } : x));
    if (halves.some((x) => !x.down)) return { state: { ...s, halves }, result: "hit" };
    if (s.round + 1 >= s.rounds) return { state: { ...s, halves, mode: "defeated", t: 0 }, result: "defeated" };
    return { state: { ...s, halves, mode: "rejoin", t: 0 }, result: "hit" };
  },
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

