/**
 * The Encore concert (preview only), as pure logic: where the lanes are, how
 * notes fall, which key or tap is which lane, when the music stops, which
 * frame Brent and the crowd are on, and what Brent says at the end. The
 * scene (scenes/ConcertScene.ts) only draws it. Hits, misses and stars are in
 * rhythm.ts; the chart is in encoreChart.ts.
 *
 * You can't fail: a miss only lowers the stars.
 */
import { ENCORE_BEATS, ENCORE_CHART } from "./encoreChart.js";
import { noteTime, type Chart, type Lane } from "./rhythm.js";
import type { SaveData } from "./save.js";

export const CONCERT_BPM = ENCORE_CHART.bpm;

/** Seconds in one beat. */
export function beatLength(): number {
  return 60 / CONCERT_BPM;
}

/** The song is 44 bars (176 beats) long; songs loop, so the scene must stop it. */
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

// ── The lanes ───────────────────────────────────────────────────────

/** Lane centres (px, left / middle / right) on the 1280-wide view. */
export const LANE_X: readonly [number, number, number] = [450, 640, 830];
export const LANE_WIDTH = 170;
/** Where a note is hit, and where it appears (px from the top). */
export const HIT_Y = 490;
export const TOP_Y = 70;
/** A note appears this many seconds before it is due. */
export const LEAD_S = 1.7;
/** A missed note keeps falling this long past the line before it disappears. */
export const LINGER_S = 0.35;

/** Where a note due at `due` is at song time `t`: HIT_Y at its time, TOP_Y LEAD_S before. */
export function noteY(due: number, t: number): number {
  return HIT_Y - ((due - t) / LEAD_S) * (HIT_Y - TOP_Y);
}

/** Indexes of the notes to draw at time `t` (not hit or missed yet, or just missed and still passing). */
export function visibleNotes(chart: Chart, resolved: ReadonlySet<number>, t: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < chart.notes.length; i++) {
    if (resolved.has(i)) continue;
    const ahead = noteTime(chart, chart.notes[i]) - t;
    if (ahead > LEAD_S) break; // in time order
    if (ahead >= -LINGER_S) out.push(i);
  }
  return out;
}

/** Keyboard (KeyboardEvent.code): LEFT / UP or SPACE / RIGHT, and the player-one letters. */
export function laneForKeyCode(code: string): Lane | null {
  if (code === "ArrowLeft" || code === "KeyA") return 0;
  if (code === "ArrowUp" || code === "Space" || code === "KeyW" || code === "KeyZ") return 1;
  if (code === "ArrowRight" || code === "KeyD") return 2;
  return null;
}

/** A tap anywhere goes to the nearest lane column. */
export function laneForTapX(x: number): Lane {
  const mid01 = (LANE_X[0] + LANE_X[1]) / 2;
  const mid12 = (LANE_X[1] + LANE_X[2]) / 2;
  return x < mid01 ? 0 : x < mid12 ? 1 : 2;
}

// ── The show ────────────────────────────────────────────────────────

/** "3, 2, 1, GO!" on four beats, then the song starts. */
export const COUNT_IN_BEATS = 4;

export function countInLabel(i: number): string {
  return ["3", "2", "1", "GO!"][i] || "";
}

export type BrentFrame = "perform1" | "perform2" | "perform3";

/** The big moments (beats from the start): the two chorus starts and the last chord. Brent knee-slides for two beats. */
const BIG_MOMENT_BEATS = [64, 128, 160];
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

/** How bright the hit line glows (1 to 0) this many seconds after a hit. */
export function hitLineFlash(sinceHit: number): number {
  return Math.max(0, 1 - sinceHit / 0.25);
}

// ── The results ─────────────────────────────────────────────────────

export interface ConcertResults {
  /** Brent's line for this many stars. */
  line: string;
  /** What he says as he hands over the pass. */
  pass: string;
}

const PASS_LINE = "Here's your VIP backstage pass, like I promised. Come back for an encore anytime!";

export function concertResults(stars: 1 | 2 | 3): ConcertResults {
  const line = stars === 3 ? "You rocked it, Shinedown Nation!" : stars === 2 ? "That was awesome, Shinedown Nation! The crowd loved it!" : "What a night! Every show starts somewhere, Shinedown Nation!";
  return { line, pass: PASS_LINE };
}

/** Played the concert: the pass is Arni's. Doing it again changes nothing. */
export function finishConcert(s: SaveData): SaveData {
  return s.concertDone ? s : { ...s, concertDone: true };
}
