/**
 * The concert's rhythm game, as pure logic (no Phaser): charts, timing
 * windows, matching a strum to a note, and scoring. The scene feeds it the
 * audio clock (SoundBank.songTime) and Arni's strums.
 *
 * A chart is a list of notes rolling along three catwalks (lanes). Arni stands
 * on one of them with his guitar and strums each note as it reaches him, on
 * the beat; a long note is held down.
 *
 * You can't fail: a miss only breaks the combo and lowers the star rating.
 */

/** Catwalks, top to bottom. */
export type Lane = 0 | 1 | 2;

export interface ChartNote {
  /** Quarter notes from the start of the song (16th-note fractions allowed). */
  beat: number;
  /** "all": a chord across every catwalk, so any lane will do (the big hits). */
  lane: Lane | "all";
  /** A long note: keep the strum held for this many beats. */
  hold?: number;
}

export interface Chart {
  bpm: number;
  /** Seconds from the start of the song to beat 0 (latency/count-in tweak). */
  offset: number;
  /** In time order. */
  notes: ChartNote[];
}

export type Judgement = "perfect" | "good" | "miss";

/** Strum within this many seconds of a note's beat: perfect. */
export const PERFECT_S = 0.08;
/** ...within this many: good. Beyond it the note is a miss. */
export const GOOD_S = 0.18;
/** Beats between two strums (from the end of a long note). */
export const MIN_GAP_BEATS = 1;
/** Beats needed to get to the next lane (one more for each lane further). */
export const LANE_CHANGE_BEATS = 2;
/** A long note lasts at least this many beats, so it doesn't look like a short one. */
export const MIN_HOLD_BEATS = 1;

const EPS = 1e-9;

/** Problems with a chart, in plain words; empty means it is good to go. */
export function validateChart(chart: Chart, songLengthBeats: number): string[] {
  const problems: string[] = [];
  if (!(chart.bpm > 0)) problems.push(`bpm must be positive (got ${chart.bpm})`);
  /** The last note that needed a particular lane, and when it was over. */
  let from: { beat: number; lane: Lane } | null = null;
  chart.notes.forEach((n, i) => {
    const at = `note ${i} (beat ${n.beat}, lane ${n.lane})`;
    const q = n.beat * 4;
    if (Math.abs(q - Math.round(q)) > EPS) problems.push(`${at}: off the 16th-note grid`);
    if (n.beat < 0 || n.beat >= songLengthBeats) problems.push(`${at}: outside the song (0 to ${songLengthBeats} beats)`);
    if (n.hold !== undefined) {
      const h = n.hold * 4;
      if (Math.abs(h - Math.round(h)) > EPS || n.hold < MIN_HOLD_BEATS) problems.push(`${at}: a long note lasts ${MIN_HOLD_BEATS} beat or more, in 16ths (got ${n.hold})`);
      if (n.beat + n.hold > songLengthBeats) problems.push(`${at}: held past the end of the song`);
    }
    if (i > 0) {
      const gap = restBefore(chart, i);
      if (n.beat < chart.notes[i - 1].beat) problems.push(`${at}: out of order (comes before note ${i - 1})`);
      else if (gap < MIN_GAP_BEATS - EPS) problems.push(`${at}: only ${gap} beats after note ${i - 1}`);
    }
    if (n.lane === "all") return;
    if (n.lane !== 0 && n.lane !== 1 && n.lane !== 2) {
      problems.push(`${at}: lane must be 0, 1, 2 or "all"`);
      return;
    }
    const hops = from ? Math.abs(n.lane - from.lane) : 0;
    if (from && hops > 0 && n.beat >= from.beat && n.beat - from.beat < LANE_CHANGE_BEATS + hops - 1 - EPS) problems.push(`${at}: no time to get there from lane ${from.lane} (beat ${from.beat})`);
    from = { beat: n.beat + (n.hold || 0), lane: n.lane };
  });
  return problems;
}

/** Beats free before note `i`: from the end of the one before it (or the start of the song). */
export function restBefore(chart: Chart, i: number): number {
  if (i === 0) return chart.notes[0].beat;
  const before = chart.notes[i - 1];
  return chart.notes[i].beat - before.beat - (before.hold || 0);
}

/** When a note is due, in seconds from the start of the song. */
export function noteTime(chart: Chart, note: ChartNote): number {
  return chart.offset + (note.beat * 60) / chart.bpm;
}

export function judge(noteTimeSec: number, pressTimeSec: number): Judgement {
  const off = Math.abs(pressTimeSec - noteTimeSec);
  return off <= PERFECT_S + EPS ? "perfect" : off <= GOOD_S + EPS ? "good" : "miss";
}

export interface Match {
  /** Index into chart.notes. */
  index: number;
  judgement: "perfect" | "good";
}

/**
 * Which note does a strum on `lane` at `pressTime` play? The nearest one on
 * that lane (or on all of them) that is not in `resolved` (already played or
 * missed) and is within the good window; null for a strum at nothing.
 */
export function matchPress(chart: Chart, resolved: ReadonlySet<number>, lane: Lane, pressTime: number): Match | null {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < chart.notes.length; i++) {
    const n = chart.notes[i];
    if ((n.lane !== lane && n.lane !== "all") || resolved.has(i)) continue;
    const t = noteTime(chart, n);
    if (t - pressTime > GOOD_S + EPS) break; // notes are in time order
    const d = Math.abs(pressTime - t);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (best < 0) return null;
  const j = judge(noteTime(chart, chart.notes[best]), pressTime);
  return j === "miss" ? null : { index: best, judgement: j };
}

/** Notes whose good window has passed by time `t` without being resolved: each one is a miss. */
export function expireMisses(chart: Chart, resolved: ReadonlySet<number>, t: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < chart.notes.length; i++) {
    if (resolved.has(i)) continue;
    if (noteTime(chart, chart.notes[i]) + GOOD_S + EPS < t) out.push(i);
    else break; // in time order
  }
  return out;
}

// ── Scoring ────────────────────────────────────────────────────────

export interface ScoreState {
  combo: number;
  bestCombo: number;
  score: number;
  perfect: number;
  good: number;
  miss: number;
}

const POINTS = { perfect: 100, good: 60 } as const;
/** Each note in a combo adds this much, up to COMBO_CAP notes. */
const COMBO_STEP = 5;
const COMBO_CAP = 20;

export function newScore(): ScoreState {
  return { combo: 0, bestCombo: 0, score: 0, perfect: 0, good: 0, miss: 0 };
}

export function applyJudgement(s: ScoreState, j: Judgement): ScoreState {
  if (j === "miss") return { ...s, combo: 0, miss: s.miss + 1 };
  const bonus = Math.min(s.combo, COMBO_CAP) * COMBO_STEP;
  const combo = s.combo + 1;
  return {
    ...s,
    combo,
    bestCombo: Math.max(s.bestCombo, combo),
    score: s.score + POINTS[j] + bonus,
    perfect: s.perfect + (j === "perfect" ? 1 : 0),
    good: s.good + (j === "good" ? 1 : 0),
  };
}

/** Points for each beat of a long note held. */
const HOLD_POINTS = 50;

/** A long note was held for this many beats. Letting go early just earns less. */
export function applyHold(s: ScoreState, beats: number): ScoreState {
  return beats > 0 ? { ...s, score: s.score + Math.round(beats * HOLD_POINTS) } : s;
}

/** 1 to 3 stars from the share of notes hit (perfect or good): 3 at 85%, 2 at 60%. You always get at least 1. */
export function stars(s: ScoreState): 1 | 2 | 3 {
  const total = s.perfect + s.good + s.miss;
  if (total === 0) return 1;
  const acc = (s.perfect + s.good) / total;
  return acc >= 0.85 - EPS ? 3 : acc >= 0.6 - EPS ? 2 : 1;
}
