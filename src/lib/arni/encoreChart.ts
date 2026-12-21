/**
 * The one concert chart, hand-made for the `encore` song (140 bpm, 44 bars =
 * 176 beats). Kid-friendly: mostly on the beat, 8ths in the choruses, a few
 * two-lane moments on the big hits, a calm breakdown. Lanes: 0 left, 1 middle
 * (jump), 2 right. Gap rules are in rhythm.ts (same lane >= 1/2 beat; across
 * lanes >= 1/4 beat or exactly together).
 */
import type { Chart, ChartNote, Lane } from "./rhythm.js";

/** The song is 44 bars of 4 beats. */
export const ENCORE_BEATS = 176;

/** [bar (0-based), beat in the bar, lane(s)] */
type Hit = readonly [number, number, Lane | readonly [Lane, Lane]];

const HITS: Hit[] = [
  // intro (bars 0-3): the lead arrives in bar 2; first notes land on the bar-2 melody
  [2, 0, 1],
  [2, 2, 0],
  [3, 0, 2],
  [3, 2, 1],
  // verse (bars 4-11): one note per half-bar, following the sparse lead
  [4, 0, 1],
  [4, 1.5, 0],
  [4, 3, 2],
  [5, 0, 1],
  [5, 1.5, 2],
  [5, 3, 0],
  [6, 0, 0],
  [6, 1.5, 1],
  [6, 3, 2],
  [7, 0, 1],
  [7, 2, 2],
  [8, 0, 0],
  [8, 1.5, 1],
  [8, 2, 2],
  [9, 0, 1],
  [9, 1, 0],
  [9, 2, 1],
  [10, 0, 2],
  [10, 1, 1],
  [10, 2, 0],
  [10, 3, 1],
  [11, 0, 2],
  [11, 2, 1],
  // pre-chorus (bars 12-15): steady beats, climbing across the lanes
  [12, 0, 0],
  [12, 1, 0],
  [12, 2, 1],
  [12, 3, 1],
  [13, 0, 1],
  [13, 1, 1],
  [13, 2, 2],
  [13, 3, 2],
  [14, 0, 2],
  [14, 1, 2],
  [14, 2, [0, 2]],
  [14, 3, 1],
  [15, 0, 0],
  [15, 1, 1],
  [15, 2, 2],
  [15, 3, 2],
  // chorus (bars 16-23): held notes get a tap, the 8ths of the answer get a pair of taps
  [16, 0, [0, 2]],
  [16, 2, 1],
  [16, 3, 0],
  [17, 0, 2],
  [17, 1.5, 1],
  [17, 2, 0],
  [17, 3, 1],
  [18, 0, 1],
  [18, 2, 0],
  [18, 3, 2],
  [19, 0, [0, 2]],
  [19, 2, 1],
  [19, 2.5, 0],
  [19, 3, 2],
  [20, 0, [0, 1]],
  [20, 2, 1],
  [20, 3, 2],
  [21, 0, 2],
  [21, 2, 1],
  [21, 2.5, 0],
  [21, 3, 1],
  [22, 0, 0],
  [22, 1, 1],
  [22, 2, 2],
  [22, 3, 1],
  [23, 0, [1, 2]],
  [23, 2, 0],
  [23, 3, 1],
  // riff (bars 24-27): on the chugs, every beat, with the big hits as pairs
  [24, 0, 1],
  [24, 1, 0],
  [24, 2, 1],
  [24, 3, 2],
  [25, 0, 1],
  [25, 1, 2],
  [25, 2, 1],
  [25, 3, 0],
  [26, 0, 0],
  [26, 1, 1],
  [26, 2, 2],
  [26, 3, 1],
  [27, 0, [0, 2]],
  [27, 2, 1],
  [27, 3, 2],
  // breakdown (bars 28-31): slow and calm, one note per bar-half
  [28, 0, 1],
  [28, 2, 0],
  [29, 0, 1],
  [29, 2, 2],
  [30, 0, 1],
  [30, 2, 0],
  [31, 0, 1],
  [31, 2, 2],
  [31, 3, 1],
  // chorus 2 (bars 32-39): the big finish
  [32, 0, [0, 2]],
  [32, 2, 1],
  [32, 3, 0],
  [33, 0, 2],
  [33, 1.5, 1],
  [33, 2, 0],
  [33, 3, 1],
  [34, 0, 1],
  [34, 2, 0],
  [34, 3, 2],
  [35, 0, [0, 2]],
  [35, 2, 1],
  [35, 2.5, 0],
  [35, 3, 2],
  [36, 0, [0, 1]],
  [36, 2, 1],
  [36, 3, 2],
  [37, 0, 2],
  [37, 2, 1],
  [37, 2.5, 0],
  [37, 3, 1],
  [38, 0, 0],
  [38, 1, 1],
  [38, 2, 2],
  [38, 3, 1],
  [39, 0, 1],
  [39, 1, 0],
  [39, 2, 2],
  [39, 3, 1],
  // outro (bars 40-43): a couple of closing hits, then the chord rings
  [40, 0, [0, 2]],
  [40, 2, 1],
  [41, 0, 1],
  [41, 2, [0, 2]],
  [42, 0, [0, 1]],
];

function build(): ChartNote[] {
  const notes: ChartNote[] = [];
  for (const [bar, beat, lanes] of HITS) {
    const at = bar * 4 + beat;
    if (typeof lanes === "number") notes.push({ beat: at, lane: lanes });
    else for (const lane of lanes) notes.push({ beat: at, lane });
  }
  return notes;
}

export const ENCORE_CHART: Chart = { bpm: 140, offset: 0, notes: build() };
