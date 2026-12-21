/**
 * The concert's song: an original rock anthem in drop-D (104 bpm), played by
 * the rock band in rockKit.ts instead of the chip oscillators. The style is
 * the reference (modern American radio rock: struggle turning into uplift, a
 * near-bare verse against a wall of sound, a tune a crowd can sing); no real
 * song's riff, chord loop, melody or words are used. The research behind it is
 * summed up in docs/arni-encore-spec.md.
 *
 * 38 bars, about 88 seconds, played once (the format loops, so the concert
 * scene stops it):
 *   intro      4  a small clean hook alone, then the low riff crashes in under it
 *   verse      8  Dm F Bb C ×2: clean picking, a pad, rim clicks; palm mutes and full drums from half way
 *   pre        4  Gm Bb C C: toms and snare build, then one beat of silence
 *   chorus     8  Bb F C Dm, Bb F G C: it lifts to the major; ringing chords, the crowd sings "whoa"
 *   breakdown  4  half-time riff with stomps and claps, then just the hook
 *   chorus2    8  two bars with only the crowd, clean guitar and lead; then everything, higher, in harmony
 *   outro      2  hits on Bb and C, and a huge F major chord
 *
 * Arni's part (what the chart asks for) is the lead and the open chords.
 * Guitar riffs are written on one line: `D2` is an open power chord, `D2x` a
 * palm mute. splitMutes() turns that into the two tracks the band plays.
 */
import type { Song } from "./music.js";

export type EncoreSection = "intro" | "verse" | "pre" | "chorus" | "breakdown" | "chorus2" | "outro";

/** Bars [from, to) of each part. */
export const ENCORE_SECTIONS: Record<EncoreSection, readonly [number, number]> = {
  intro: [0, 4],
  verse: [4, 12],
  pre: [12, 16],
  chorus: [16, 24],
  breakdown: [24, 28],
  chorus2: [28, 36],
  outro: [36, 38],
};
/** The last chorus starts with this many stripped-back bars before the band crashes in. */
export const STRIPPED_BARS = 2;
export const ENCORE_BARS = 38;
export const ENCORE_BPM = 104;

const STEPS = 16;

function bar(tokens: string): string {
  const n = tokens.trim().split(/\s+/).length;
  if (n !== STEPS) throw new Error(`A bar needs ${STEPS} steps, got ${n}: ${tokens}`);
  return tokens;
}
const join = (bars: string[]): string => bars.map(bar).join(" | ");
const times = (n: number, b: string): string[] => {
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(b);
  return out;
};
const REST = ". . . . . . . . . . . . . . . .";

/** One guitar part into its open chords and its palm mutes (a hold belongs to whichever was struck last). */
function splitMutes(pattern: string): { open: string; mute: string } {
  const open: string[] = [];
  const mute: string[] = [];
  let last: string[] | null = null;
  for (const tok of pattern.split(/\s+/)) {
    if (tok === "|") {
      open.push(tok);
      mute.push(tok);
      continue;
    }
    if (tok === "-") {
      open.push(last === open ? "-" : ".");
      mute.push(last === mute ? "-" : ".");
      continue;
    }
    const muted = tok.charAt(tok.length - 1) === "x";
    last = tok === "." ? null : muted ? mute : open;
    open.push(tok === "." || muted ? "." : tok);
    mute.push(muted ? tok.slice(0, -1) : ".");
  }
  return { open: open.join(" "), mute: mute.join(" ") };
}

const parts = (...groups: string[][]): string => join(([] as string[]).concat(...groups));
const rest = (n: number): string[] => times(n, REST);

// ── Guitars ─────────────────────────────────────────────────────────

const RIFF_A = "D2 - D2x D2x . D2x D2x . F2 - - D2x G2 - F2 -";
const RIFF_B = "D2 - D2x D2x . D2x D2x . Ab2 - G2 - F2 - D2x D2x";
const RIFF_C = "D2 - D2x D2x . D2x D2x . F2 - - D2x C3 - Bb2 -";

/** A chorus bar: the chord rings, then pushes into the next one. */
const ring = (c: string): string => `${c} - - - - - ${c} - ${c} - - - ${c} - ${c} -`;
const chug = (c: string): string => `${c}x . ${c}x . ${c}x . ${c}x . ${c}x . ${c}x . ${c}x . ${c}x .`;
const swell = (c: string): string => `${c} - - - - - - - ${c}x . ${c}x . ${c}x . ${c}x .`;

const CHORUS_ROOTS = ["Bb2", "F2", "C3", "D2", "Bb2", "F2", "G2", "C3"];
const GUITAR = parts(
  rest(2),
  [RIFF_A, RIFF_C],
  rest(4),
  ["D2", "F2", "Bb2", "C3"].map(chug),
  ["G2", "Bb2", "C3"].map(swell),
  ["C3 - - - - - - - - - - - . . . ."],
  CHORUS_ROOTS.map(ring),
  [RIFF_A, RIFF_B, RIFF_A, REST],
  rest(STRIPPED_BARS),
  CHORUS_ROOTS.slice(STRIPPED_BARS).map(ring),
  ["Bb2 - - - . . Bb2 - C3 - - - . . C3 -", "F2 - - - - - - - - - - - - - - -"],
);

/** The hook: the first thing you hear, and what is left when everything else drops out. */
const HOOK = ["D4 - A4 - F4 - C5 - A4 - F4 - G4 - A4 -", "D4 - Bb4 - F4 - C5 - Bb4 - F4 - G4 - F4 -"];
/** Clean picking: eight notes a bar through the chord. */
const pick = (a: string, b: string, c: string, d: string): string => `${a} - ${b} - ${c} - ${d} - ${c} - ${b} - ${c} - ${b} -`;
const VERSE_CLEAN = [pick("D3", "A3", "D4", "F4"), pick("F3", "C4", "F4", "A4"), pick("Bb2", "F3", "Bb3", "D4"), pick("C3", "G3", "C4", "E4")];
const CLEAN = parts(HOOK, HOOK, VERSE_CLEAN, VERSE_CLEAN, rest(4), rest(8), rest(3), [HOOK[0]], [pick("Bb2", "F3", "Bb3", "D4"), pick("F3", "C4", "F4", "A4")], rest(6), rest(2));

// ── The lead: it sings the tune, and stays in a singer's range ──
// The verse is low and short of breath; the chorus leaps to a long note and
// steps down from it. The highest note is saved for the last chorus.

const CHORUS_LEAD = [
  "F4 - Bb4 - - - - - - - A4 - G4 - F4 -",
  "A4 - - - - - - - . . F4 - G4 - A4 -",
  "C5 - - - - - Bb4 - A4 - G4 - - - - -",
  "A4 - - - - - - - F4 - - - . . F4 -",
  "F4 - Bb4 - - - - - - - C5 - Bb4 - A4 -",
  "C5 - - - - - - - . . A4 - G4 - F4 -",
  "G4 - - - B4 - - - - - - - A4 - G4 -",
  "C5 - - - - - - - - - - - . . . .",
];
const LEAD = parts(
  rest(4),
  [
    ". . . . D4 - D4 - E4 - F4 - - - . .",
    "F4 - E4 - D4 - - - C4 - - - . . . .",
    ". . . . D4 - D4 - F4 - G4 - - - . .",
    "G4 - F4 - E4 - - - - - . . . . . .",
    ". . . . D4 - F4 - G4 - A4 - - - . .",
    "A4 - G4 - F4 - - - C4 - - - . . . .",
    ". . . . F4 - F4 - G4 - F4 - D4 - - -",
    "E4 - - - G4 - - - - - - - . . . .",
  ],
  [
    "G4 - - - G4 - G4 - Bb4 - - - A4 - G4 -",
    "F4 - - - F4 - G4 - A4 - - - Bb4 - - -",
    "G4 - - - G4 - A4 - Bb4 - - - C5 - - -",
    "C5 - - - - - - - - - - - . . . .",
  ],
  CHORUS_LEAD,
  rest(4),
  CHORUS_LEAD.slice(0, STRIPPED_BARS),
  [
    "C5 - - - D5 - - - C5 - A4 - G4 - - -",
    "A4 - - - D5 - - - - - - - . . F4 -",
    "F4 - Bb4 - - - D5 - - - - - C5 - Bb4 -",
    "C5 - - - - - - - . . A4 - G4 - F4 -",
    "G4 - - - B4 - - - D5 - - - C5 - B4 -",
    "C5 - - - - - - - - - - - . . . .",
  ],
  ["Bb4 - - - . . Bb4 - C5 - - - . . C5 -", "C5 - - - - - - - - - - - - - - -"],
);
/** A second voice under the lead, only when the last chorus is in full swing. */
const HARMONY = parts(rest(30), [
  "G4 - - - Bb4 - - - G4 - F4 - E4 - - -",
  "F4 - - - A4 - - - - - - - . . . .",
  "D4 - F4 - - - Bb4 - - - - - A4 - G4 -",
  "A4 - - - - - - - . . F4 - E4 - C4 -",
  "D4 - - - G4 - - - B4 - - - A4 - G4 -",
  "G4 - - - - - - - - - - - . . . .",
  "F4 - - - . . F4 - G4 - - - . . G4 -",
  "A4 - - - - - - - - - - - - - - -",
]);

// ── The crowd ("whoa"): they sing the note that makes each chord major or minor ──

const whoa = (n: string): string => `${n} - - - - - ${n} - ${n} - - - - - . .`;
const CHORUS_VOICES = ["D4", "C4", "E4", "F4", "D4", "C4", "B3", "E4"].map(whoa);
const VOICES = parts(rest(16), CHORUS_VOICES, rest(4), CHORUS_VOICES, ["D4 - - - . . D4 - E4 - - - . . E4 -", "A4 - - - - - - - - - - - - - - -"]);

const PAD = parts(
  rest(4),
  ["D3", "F3", "Bb2", "C3", "D3", "F3", "Bb2", "C3"].map((n) => `${n} - - - - - - - - - - - - - - -`),
  ["G3", "Bb3", "C4"].map((n) => `${n} - - - - - - - - - - - - - - -`),
  ["C4 - - - - - - - - - - - . . . ."],
  ["Bb3", "F3", "C4", "D3", "Bb3", "F3", "G3", "C4"].map((n) => `${n} - - - - - - - - - - - - - - -`),
  rest(3),
  ["D3 - - - - - - - - - - - - - - -"],
  ["Bb3", "F3", "C4", "D3", "Bb3", "F3", "G3", "C4"].map((n) => `${n} - - - - - - - - - - - - - - -`),
  ["Bb3 - - - - - - - C4 - - - - - - -", "F3 - - - - - - - - - - - - - - -"],
);

// ── Bass ────────────────────────────────────────────────────────────

const drive = (n: string): string => `${n} - ${n} - ${n} - ${n} - ${n} - ${n} - ${n} - ${n} -`;
const hold = (n: string): string => `${n} - - - - - - - ${n} - - - . . ${n} -`;
const riffBass = (end: string): string => `D2 - D2 D2 . D2 D2 . ${end}`;
const CHORUS_BASS = ["Bb1", "F2", "C2", "D2", "Bb1", "F2", "G1", "C2"].map(drive);
const BASS = parts(
  rest(2),
  [riffBass("F2 - - D2 G2 - F2 -"), riffBass("F2 - - D2 C2 - Bb1 -")],
  ["D2", "F2", "Bb1", "C2"].map(hold),
  ["D2", "F2", "Bb1", "C2"].map(drive),
  [drive("G1"), drive("Bb1"), drive("C2"), "C2 - - - - - - - - - - - . . . ."],
  CHORUS_BASS,
  [riffBass("F2 - - D2 G2 - F2 -"), riffBass("Ab2 - G2 - F2 - D2 D2"), riffBass("F2 - - D2 G2 - F2 -"), REST],
  ["Bb1 - - - - - - - - - - - - - - -", "F2 - - - - - - - - - - - - - - -"],
  CHORUS_BASS.slice(STRIPPED_BARS),
  ["Bb1 - - - . . Bb1 - C2 - - - . . C2 -", "F2 - - - - - - - - - - - - - - -"],
);

// ── Drums: k kick, s snare, r rim, t tom, p claps · h closed hat, o open hat, c crash ──

const RIFF_KIT = "k . k k s . k . k . . k s . k .";
const SOFT_KIT = "k . . . r . . . k . k . r . . .";
const VERSE_KIT = "k . . . s . . . k . k . s . . .";
const CHORUS_KIT = "k . . k s . k . k . k . s . k .";
const HALF_KIT = "k . . k . . k . s . . . k . . .";
const FILL = "k . . . s . s s t t t t s s t t";
const KIT = parts(
  [REST, ". . . . . . . . . . . . t t t t", RIFF_KIT, "k . k k s . k . k . s s t t t t"],
  times(4, SOFT_KIT),
  times(3, VERSE_KIT),
  ["k . . . s . . . k . s s s . t t"],
  ["k . t . k . t . k . t . k . t t", "k . t . s . t . k . t . s . t t", "s . s . s . s . s s s s s s s s", "k . . . . . . . t . t . . . . ."],
  times(7, CHORUS_KIT),
  [FILL],
  [HALF_KIT, HALF_KIT, "k . . k . . k . s . . . s s s s", REST],
  ["k . . . . . . . k . . . . . . .", "k . . . . . . . s . s . s s s s"],
  times(5, CHORUS_KIT),
  [FILL],
  ["k . . . s . k . k . . . s . k .", "k . . . . . . . . . . . . . . ."],
);

const HAT_8 = "h . h . h . h . h . h . h . h .";
const OPEN_4 = "o . . . o . . . o . . . o . . .";
const CLAP_24 = ". . . . p . . . . . . . p . . .";
const crash = (b: string): string => `c${b.slice(1)}`;
const CYMBALS = parts(
  rest(2),
  [crash(OPEN_4), OPEN_4],
  rest(4),
  times(4, HAT_8),
  [crash(REST), REST, REST, crash(REST)],
  times(4, "x").map((_, i) => (i % 2 ? OPEN_4 : crash(OPEN_4))),
  times(4, "x").map((_, i) => (i % 2 ? OPEN_4 : crash(OPEN_4))),
  [crash(REST), REST, REST, REST],
  rest(STRIPPED_BARS),
  times(6, crash(OPEN_4)),
  ["c . . . . . c . c . . . . . c .", crash(REST)],
);
/** The crowd claps along: the breakdown, the quiet start of the last chorus, and right to the end. */
const CLAPS = parts(rest(24), [". . . . p . . . . . . . p . p .", CLAP_24, ". . . . p . . . . . . . p . p .", CLAP_24], times(8, CLAP_24), rest(2));

const guitar = splitMutes(GUITAR);

export const ENCORE_SONG: Song = {
  bpm: ENCORE_BPM,
  kit: "rock",
  tracks: [
    { instrument: "lead", pattern: LEAD },
    { instrument: "lead", pattern: HARMONY },
    { instrument: "guitar", pattern: guitar.open },
    { instrument: "mute", pattern: guitar.mute },
    { instrument: "clean", pattern: CLEAN },
    { instrument: "voices", pattern: VOICES },
    { instrument: "pad", pattern: PAD },
    { instrument: "bass", pattern: BASS },
    { instrument: "drums", pattern: KIT },
    { instrument: "drums", pattern: CYMBALS },
    { instrument: "drums", pattern: CLAPS },
  ],
};
