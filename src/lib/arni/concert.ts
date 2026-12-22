/**
 * The Encore concert (preview only), as pure logic: where the catwalks are,
 * how the notes roll along them, the lesson before the song, which key or
 * thumb does what, when the music stops, which frame Brent and the crowd are on, and what
 * Brent says at the end. The scene (scenes/ConcertScene.ts) only draws it.
 * Hits, misses and stars are in rhythm.ts; the chart is in encoreChart.ts.
 *
 * You can't fail: a miss only lowers the stars.
 */
import { ENCORE_BARS, ENCORE_SECTIONS, STRIPPED_BARS } from "./audio/encoreSong.js";
import { VIEW_WIDTH } from "./constants.js";
import { ENCORE_BEATS, ENCORE_CHART } from "./encoreChart.js";
import { noteTime, type Chart, type ChartNote, type Lane } from "./rhythm.js";
import type { SaveData } from "./save.js";

export const CONCERT_BPM = ENCORE_CHART.bpm;

/** Seconds in one beat. */
export function beatLength(): number {
  return 60 / CONCERT_BPM;
}

/** Songs loop, so the scene must stop it. */
export const SONG_LENGTH_S = (ENCORE_BEATS * 60) / CONCERT_BPM;
/**
 * Stop the music this early: the audio scheduler looks 0.15 s ahead and would
 * queue the loop's first notes just after the end. Everything already queued,
 * the last chord included, still rings out.
 */
export const STOP_MUSIC_S = SONG_LENGTH_S - 0.2;

export function shouldStopMusic(songTime: number): boolean {
  return songTime >= STOP_MUSIC_S;
}

export function isSongOver(songTime: number): boolean {
  return songTime >= SONG_LENGTH_S;
}

// ── The catwalks ────────────────────────────────────────────────────

/** Where feet stand on each catwalk (px, top to bottom), on the 1280x720 view. */
export const LANE_Y: readonly [number, number, number] = [290, 412, 534];
/** Arni runs on the spot here; the catwalks and the notes come to him. */
export const ARNI_X = 300;
/** The ring a note is in on its beat, just past the end of his guitar. */
export const HIT_X = ARNI_X + 84;
/** Notes and the ring are level with his guitar: this far above the catwalk. */
export const NOTE_UP = 42;
/** Where notes come out of the amps. */
export const AMP_X = 1010;
/** A note leaves the amps this long before its beat (four beats). */
export const LEAD_S = (4 * 60) / CONCERT_BPM;
/** How fast notes (and the catwalks under them) roll, px a second. */
export const ROLL_SPEED = (AMP_X - HIT_X) / LEAD_S;
/** A note that wasn't played keeps rolling until it is off the left edge. */
const LINGER_S = (HIT_X + 60) / ROLL_SPEED;

/** How long a long note's tail is (px). */
export function tailLength(note: ChartNote, bpm: number): number {
  return (((note.hold || 0) * 60) / bpm) * ROLL_SPEED;
}

/** Where a note due at `due` is at song time `t`. */
export function noteX(due: number, t: number): number {
  return HIT_X + (due - t) * ROLL_SPEED;
}

/** Indexes of the notes to draw at time `t`: out of the amps, not `done`, not off the screen yet (tail and all). */
export function visibleNotes(chart: Chart, done: ReadonlySet<number>, t: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < chart.notes.length; i++) {
    const ahead = noteTime(chart, chart.notes[i]) - t;
    if (ahead > LEAD_S) break; // in time order
    const tail = ((chart.notes[i].hold || 0) * 60) / chart.bpm;
    if (ahead + tail >= -LINGER_S && !done.has(i)) out.push(i);
  }
  return out;
}

/** The lane to head for: the next note on its way that needs a particular one (all-lanes chords don't), or null. */
export function nextLane(chart: Chart, resolved: ReadonlySet<number>, t: number): Lane | null {
  for (let i = 0; i < chart.notes.length; i++) {
    const n = chart.notes[i];
    if (noteTime(chart, n) - t > LEAD_S) return null;
    if (n.lane !== "all" && !resolved.has(i)) return n.lane;
  }
  return null;
}

// ── Arni ────────────────────────────────────────────────────────────

export type KeyAction = "strum" | "up" | "down";

/** Keyboard (KeyboardEvent.code): the game's own jump keys strum, and UP / DOWN go between catwalks. */
export function keyAction(code: string): KeyAction | null {
  if (code === "Space" || code === "KeyZ") return "strum";
  if (code === "ArrowUp" || code === "KeyW") return "up";
  if (code === "ArrowDown" || code === "KeyS") return "down";
  return null;
}

export function hopLane(lane: Lane, dir: "up" | "down"): Lane {
  if (dir === "up") return lane === 2 ? 1 : 0;
  return lane === 0 ? 1 : 2;
}

// Touch: two thumbs, two jobs, and no small targets. The right half of the
// screen is all STRUM (its button is drawn where JUMP is in every level). The left
// half picks the catwalk level with the thumb: one tap or slide goes straight
// there, with nothing to count.

export const LANE_PAD_X = 92;
/** The lane pads are level with Arni's body on each catwalk. */
export const LANE_PAD_Y: readonly [number, number, number] = [LANE_Y[0] - 45, LANE_Y[1] - 45, LANE_Y[2] - 45];
/** A thumb must go this far past the border between two lanes to change. */
const LANE_STICKY_PX = 14;

export function isStrumSide(x: number): boolean {
  return x >= VIEW_WIDTH / 2;
}

/** The lane beside a left thumb at height `y`, given the lane Arni is on now. */
export function laneForThumb(y: number, current: Lane): Lane {
  const top = (LANE_PAD_Y[0] + LANE_PAD_Y[1]) / 2;
  const bottom = (LANE_PAD_Y[1] + LANE_PAD_Y[2]) / 2;
  const a = top + (current === 0 ? LANE_STICKY_PX : -LANE_STICKY_PX);
  const b = bottom + (current === 2 ? -LANE_STICKY_PX : LANE_STICKY_PX);
  return y < a ? 0 : y > b ? 2 : 1;
}

// ── The lesson ──────────────────────────────────────────────────────

export interface LessonStep {
  lane: Lane;
  /** Beats to hold, for the long-note step. */
  hold?: number;
  text: (touch: boolean) => string;
}

/** Before the song: each note rolls into the ring and waits there until it is played, so nobody has to guess the rules. */
export const LESSON: readonly LessonStep[] = [
  { lane: 1, text: (touch) => (touch ? "IN THE RING? HIT STRUM!" : "IN THE RING? HIT SPACE TO STRUM!") },
  { lane: 0, text: (touch) => (touch ? "TAP ▲ TO CHANGE CATWALK, THEN STRUM!" : "PRESS ▲ TO CHANGE CATWALK, THEN STRUM!") },
  { lane: 1, hold: 2, text: (touch) => (touch ? "BACK DOWN, AND HOLD THE LONG ONES!" : "BACK DOWN ▼, AND HOLD THE LONG ONES!") },
];

/** Does this strum play the lesson's note? `inRing`: it has arrived. */
export function lessonStrum(step: LessonStep, lane: Lane, inRing: boolean): boolean {
  return inRing && lane === step.lane;
}

// ── The show ────────────────────────────────────────────────────────

/** "3, 2, 1, GO!" on four beats, then the song starts. */
export const COUNT_IN_BEATS = 4;

export function countInLabel(i: number): string {
  return ["3", "2", "1", "GO!"][i] || "";
}

export type BrentFrame = "perform1" | "perform2" | "perform3";

/** The big moments (beats from the start): the first chorus, the band crashing in for the last one, and the final chord. Brent knee-slides for two beats and the flames go up. */
const BIG_MOMENT_BEATS = [ENCORE_SECTIONS.chorus[0], ENCORE_SECTIONS.chorus2[0] + STRIPPED_BARS, ENCORE_BARS - 1].map((bar) => bar * 4);
const KNEE_SLIDE_BEATS = 2;

/** Brent's frame at song time `t`: bobbing between 1 and 2 on the beat, the knee slide on big moments. */
export function brentFrame(t: number): BrentFrame {
  const beat = t / beatLength();
  for (const m of BIG_MOMENT_BEATS) if (beat >= m && beat < m + KNEE_SLIDE_BEATS) return "perform3";
  return beat >= 0 && Math.floor(beat) % 2 === 1 ? "perform2" : "perform1";
}

/** The crowd's frame (1 or 2) at song time `t`: it bobs on every beat. */
export function crowdFrame(t: number): 1 | 2 {
  const beat = Math.floor(t / beatLength());
  return beat >= 0 && beat % 2 === 0 ? 2 : 1;
}

/** How many big moments have started by song time `t`: when it goes up, set off the flames. */
export function bigMoment(t: number): number {
  const beat = t / beatLength();
  return BIG_MOMENT_BEATS.filter((m) => beat >= m).length;
}

export interface Lighting {
  /** The stage and crowd are drawn in greys; this is the light on them. */
  colour: number;
  /** How hard the lights blaze, 0 to 1. */
  glow: number;
  /** The crowd holds up its phones. */
  phones: boolean;
  confetti: boolean;
}

/** Before the song, and between songs. */
export const HOUSE_LIGHT = 0xffc27a;
const COOL = 0x7f9cff;
const AMBER_WASH = 0xffae5c;
const GOLD = 0xffcf6e;
const HOT_RED = 0xff5c3c;

/** The light show at song time `t`: cool and dark when the song is quiet, gold when it lifts, red for the riff. */
export function lighting(t: number): Lighting {
  const at = t / beatLength() / 4;
  const S = ENCORE_SECTIONS;
  const full = S.chorus2[0] + STRIPPED_BARS;
  if (at < 2) return { colour: COOL, glow: 0.15, phones: true, confetti: false };
  if (at < S.intro[1]) return { colour: HOT_RED, glow: 0.5, phones: false, confetti: false };
  if (at < S.verse[1]) return { colour: COOL, glow: 0.15, phones: at < S.verse[0] + 4, confetti: false };
  if (at < S.pre[1]) return { colour: AMBER_WASH, glow: 0.4, phones: false, confetti: false };
  if (at < S.chorus[1]) return { colour: GOLD, glow: 0.9, phones: false, confetti: false };
  if (at < S.breakdown[1] - 1) return { colour: HOT_RED, glow: 0.5, phones: false, confetti: false };
  if (at < full) return { colour: COOL, glow: 0.15, phones: true, confetti: false };
  return { colour: GOLD, glow: 0.9, phones: false, confetti: true };
}

// ── The results ─────────────────────────────────────────────────────

/** Brent's line for this many stars. Short: the score is the big thing on the card. */
export function concertResults(stars: 1 | 2 | 3): string {
  return stars === 3 ? "You rocked it, Shinedown Nation!" : stars === 2 ? "The crowd loved it, Shinedown Nation!" : "What a night, Shinedown Nation!";
}

/** Played the concert: the pass is Arni's, and the best score is kept. A repeat that isn't a new best changes nothing. */
export function finishConcert(s: SaveData, score = 0): SaveData {
  return s.concertDone && score <= s.concertBest ? s : { ...s, concertDone: true, concertBest: Math.max(s.concertBest, score) };
}

export interface ConcertScoreCard {
  /** The best score so far, this show's included. */
  best: number;
  /** This show beat an earlier best. */
  newBest: boolean;
  /** The score to beat, and whether any show has reached it. Null when none is set. */
  target: { score: number; beaten: boolean } | null;
}

/** The scores beside this show's on the results card. `prevBest` is the best from before it, 0 with none. */
export function concertScoreCard(score: number, prevBest: number, target: number | null): ConcertScoreCard {
  const best = Math.max(score, prevBest);
  return { best, newBest: prevBest > 0 && score > prevBest, target: target === null ? null : { score: target, beaten: best >= target } };
}

/** "29,050". */
export function formatScore(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, ",");
}
