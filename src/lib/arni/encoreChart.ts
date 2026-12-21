/**
 * The one concert chart, hand-made for the `encore` song (audio/encoreSong.ts).
 * Every note is one of Arni's own (the lead's tune, or a big guitar chord), so
 * playing it is playing the song. Kid-friendly: at least a beat between
 * strums, and two beats or more to change catwalk. Long notes are the ones the
 * tune holds; "all" chords (any lane will do) mark the big hits. The rules are
 * in rhythm.ts.
 */
import { ENCORE_BARS, ENCORE_BPM } from "./audio/encoreSong.js";
import type { Chart, ChartNote, Lane } from "./rhythm.js";

export const ENCORE_BEATS = ENCORE_BARS * 4;

/** A beat in the bar (0-based), or [beat, beats held]. */
type Hit = number | readonly [number, number];
/** [bar (0-based), lane (0 top, 1 middle, 2 bottom), hits] */
type Phrase = readonly [number, Lane | "all", readonly Hit[]];

const PHRASES: Phrase[] = [
  // intro: two bars to look around while the hook plays, then the riff's stabs, all on the middle catwalk
  [2, 1, [0, 2, 3]],
  [3, 1, [0, 2, 3]],
  // verse: the tune, a question on the middle catwalk and an answer above or below
  [4, 1, [1, 2]],
  [5, 0, [0, [2, 1]]],
  [6, 1, [1, 2]],
  [7, 2, [0, [1, 1.5]]],
  [8, 1, [1, 2]],
  [9, 0, [0, [2, 1]]],
  [10, 1, [1, 2]],
  [11, 2, [0, [1, 2]]],
  // pre-chorus: every beat, climbing to a long note and a breath
  [12, 1, [1, 2, 3]],
  [13, 1, [0, 1, 2]],
  [14, 0, [0, 1, 2, 3]],
  [15, 0, [[0, 2]]],
  // chorus: a big hit, then the long singing notes
  [16, "all", [0]],
  [16, 1, [2, 3]],
  [17, 1, [[0, 2]]],
  [18, 0, [[0, 1], 2]],
  [19, 1, [[0, 2]]],
  [20, "all", [0]],
  [20, 2, [2, 3]],
  [21, 2, [[0, 2]]],
  [22, 1, [0, [1, 2]]],
  [23, "all", [[0, 2]]],
  // breakdown: the riff, then a rest while the hook plays
  [24, 1, [0, 2, 3]],
  [25, 1, [0, 2]],
  [26, 2, [0, 2, 3]],
  // last chorus: alone with the crowd, then everything
  [28, 1, [[0.5, 2]]],
  [29, 1, [[0, 2]]],
  [30, "all", [0]],
  [30, 0, [1, 2]],
  [31, 1, [0, [1, 2]]],
  [32, "all", [0]],
  [32, 2, [[1.5, 1.5]]],
  [33, 2, [[0, 2]]],
  [34, 1, [0, 1, 2, 3]],
  [35, "all", [[0, 2]]],
  // outro: two hits and the last chord, held
  [36, "all", [0, 2]],
  [37, "all", [[0, 3]]],
];

function build(): ChartNote[] {
  const notes: ChartNote[] = [];
  for (const [bar, lane, hits] of PHRASES) {
    for (const hit of hits) {
      if (typeof hit === "number") notes.push({ beat: bar * 4 + hit, lane });
      else notes.push({ beat: bar * 4 + hit[0], lane, hold: hit[1] });
    }
  }
  return notes;
}

export const ENCORE_CHART: Chart = { bpm: ENCORE_BPM, offset: 0, notes: build() };
