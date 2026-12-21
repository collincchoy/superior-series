/**
 * The concert's rhythm game, as pure logic (no Phaser): charts, timing
 * windows, matching a press to a note, and scoring. The scene feeds it the
 * audio clock (SoundBank.songTime) and key/tap presses.
 *
 * You can't fail: a miss only breaks the combo and lowers the star rating.
 */

export type Lane = 0 | 1 | 2;

export interface ChartNote {
  /** Quarter notes from the start of the song (16th-note fractions allowed). */
  beat: number;
  lane: Lane;
}

export interface Chart {
  bpm: number;
  /** Seconds from the start of the song to beat 0 (latency/count-in tweak). */
  offset: number;
  /** In time order. */
  notes: ChartNote[];
}

export type Judgement = "perfect" | "good" | "miss";

/** Press within this many seconds of a note: perfect. */
export const PERFECT_S = 0.07;
/** ...within this many: good. Beyond it the note is a miss. */
export const GOOD_S = 0.14;
/** Two notes in the same lane must be at least this many beats apart (half a beat: 8ths at most). */
export const MIN_GAP_SAME_LANE = 0.5;
/** Notes in different lanes: at least a quarter beat apart (16ths), or exactly together (a two-lane moment). */
export const MIN_GAP_ACROSS_LANES = 0.25;
/** At most this many notes may share a beat (two lanes at once; never all three). */
export const MAX_SIMULTANEOUS = 2;

const EPS = 1e-9;

/** Problems with a chart, in plain words; empty means it is good to go. */
export function validateChart(chart: Chart, songLengthBeats: number): string[] {
  const problems: string[] = [];
  if (!(chart.bpm > 0)) problems.push(`bpm must be positive (got ${chart.bpm})`);
  const notes = chart.notes;
  notes.forEach((n, i) => {
    const at = `note ${i} (beat ${n.beat}, lane ${n.lane})`;
    if (n.lane !== 0 && n.lane !== 1 && n.lane !== 2) problems.push(`${at}: lane must be 0, 1 or 2`);
    const q = n.beat * 4;
    if (Math.abs(q - Math.round(q)) > EPS) problems.push(`${at}: off the 16th-note grid`);
    if (n.beat < 0 || n.beat >= songLengthBeats) problems.push(`${at}: outside the song (0 to ${songLengthBeats} beats)`);
    if (i > 0 && n.beat < notes[i - 1].beat) problems.push(`${at}: out of order (comes before note ${i - 1})`);
  });
  for (let i = 0; i < notes.length; i++) {
    let together = 1;
    for (let j = i + 1; j < notes.length; j++) {
      const gap = notes[j].beat - notes[i].beat;
      if (gap < -EPS) continue; // already reported as out of order
      if (gap >= MIN_GAP_SAME_LANE - EPS) break; // no later note can be closer
      const same = notes[j].lane === notes[i].lane;
      const label = `notes ${i} and ${j}`;
      if (same) problems.push(`${label}: ${gap === 0 ? "duplicate" : "too close in the same lane"} (${gap} beats)`);
      else if (gap > EPS && gap < MIN_GAP_ACROSS_LANES - EPS) problems.push(`${label}: too close across lanes (${gap} beats)`);
      if (gap <= EPS) together++;
    }
    if (together > MAX_SIMULTANEOUS) problems.push(`note ${i}: ${together} notes at beat ${notes[i].beat} (max ${MAX_SIMULTANEOUS})`);
  }
  return problems;
}

/** When a note is due, in seconds from the start of the song. */
export function noteTime(chart: Chart, note: ChartNote): number {
  return chart.offset + (note.beat * 60) / chart.bpm;
}

export function judge(noteTimeSec: number, pressTimeSec: number): Judgement {
  const d = Math.abs(pressTimeSec - noteTimeSec);
  if (d <= PERFECT_S + EPS) return "perfect";
  if (d <= GOOD_S + EPS) return "good";
  return "miss";
}

export interface Match {
  /** Index into chart.notes. */
  index: number;
  judgement: "perfect" | "good";
}

/**
 * Which note does a press in `lane` at `pressTime` hit? The nearest note in
 * that lane that is not in `resolved` (already hit or missed) and is within
 * the good window; null for a stray press.
 */
export function matchPress(chart: Chart, resolved: ReadonlySet<number>, lane: Lane, pressTime: number): Match | null {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < chart.notes.length; i++) {
    const n = chart.notes[i];
    if (n.lane !== lane || resolved.has(i)) continue;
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
    else if (noteTime(chart, chart.notes[i]) - t > GOOD_S) break;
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

/** 1 to 3 stars from the share of notes hit (perfect or good): 3 at 85%, 2 at 60%. You always get at least 1. */
export function stars(s: ScoreState): 1 | 2 | 3 {
  const total = s.perfect + s.good + s.miss;
  if (total === 0) return 1;
  const acc = (s.perfect + s.good) / total;
  return acc >= 0.85 - EPS ? 3 : acc >= 0.6 - EPS ? 2 : 1;
}
