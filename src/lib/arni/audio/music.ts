/**
 * Chiptune music as readable note patterns, plus the timing math to
 * schedule them. Pure — the SoundBank turns events into oscillators.
 *
 * Pattern tokens (one per 16th-note step, `|` is just a bar divider):
 *   C5 / F#3 / Bb4  a note      .  rest      -  hold the previous note
 *   k / s / h       drums: kick, snare, hi-hat
 */
import type { Theme } from "../assets.js";
import { ENCORE_SONG } from "./encoreSong.js";

/** The chip voices are lead, bass and drums; the guitars (open chords, palm mutes, clean), the singing crowd and the string pad are the rock kit's only. */
export type Instrument = "lead" | "bass" | "drums" | "guitar" | "mute" | "clean" | "voices" | "pad";

export interface Track {
  instrument: Instrument;
  pattern: string;
}

export interface Song {
  bpm: number;
  /** "rock": played by the sampled-sounding rock band (rockKit.ts) instead of the chip oscillators. */
  kit?: "rock";
  tracks: Track[];
}

export interface NoteEvent {
  /** Seconds from the start of the song. */
  time: number;
  duration: number;
  note: string;
  instrument: Instrument;
}

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

export function noteToFreq(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Not a note: ${note}`);
  const [, letter, accidental, octave] = m;
  const semis = SEMITONES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + (Number(octave) - 4) * 12;
  return 440 * Math.pow(2, semis / 12);
}

export interface PatternNote {
  step: number;
  steps: number;
  note: string;
}

function tokens(pattern: string): string[] {
  return pattern.replace(/\|/g, " ").trim().split(/\s+/);
}

export function parsePattern(pattern: string): PatternNote[] {
  const out: PatternNote[] = [];
  let current: PatternNote | null = null;
  tokens(pattern).forEach((tok, step) => {
    if (tok === "-") {
      if (current) current.steps++;
      return;
    }
    current = null;
    if (tok === ".") return;
    current = { step, steps: 1, note: tok };
    out.push(current);
  });
  return out;
}

/** Length of one step (a 16th note) in seconds. */
export function stepSeconds(song: Song): number {
  return 60 / song.bpm / 4;
}

function songSteps(song: Song): number {
  return tokens(song.tracks[0].pattern).length;
}

/** Notes that start in [t0, t1), looping the song forever. */
export function songEvents(song: Song, t0: number, t1: number): NoteEvent[] {
  const step = stepSeconds(song);
  const loop = songSteps(song) * step;
  const events: NoteEvent[] = [];
  const firstLoop = Math.floor(t0 / loop);
  const lastLoop = Math.floor(t1 / loop);
  for (const track of song.tracks) {
    const notes = parsePattern(track.pattern);
    for (let k = firstLoop; k <= lastLoop; k++) {
      for (const n of notes) {
        const time = k * loop + n.step * step;
        if (time >= t0 - 1e-9 && time < t1 - 1e-9) {
          events.push({ time, duration: n.steps * step, note: n.note, instrument: track.instrument });
        }
      }
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

// ── The tunes (all original) ───────────────────────────────────────

const DRUMS_BOUNCY = "k . h . s . h . k . h . s . h h";

/** A stomping bar of bass: root on the beats with a pickup, fifth on 2 and 4. */
function stomp(root: string, fifth: string): string {
  return `${root} . . ${root} ${fifth} . ${root} . ${root} . . ${root} ${fifth} . ${root} .`;
}

/** A galloping bar of bass (da-da-DUM, like a ram charge), landing on the octave the second time. */
function gallop(low: string, high: string): string {
  return `${low} . ${low} ${low} ${low} - - . ${low} . ${low} ${low} ${high} - - .`;
}

/** A calypso bar of bass: root and fifth in a 3-3-2 lilt (hits on steps 0 3 6 | 8 11 14). */
function calypso(root: string, fifth: string): string {
  return `${root} . . ${root} . . ${fifth} . ${root} . . ${root} . . ${fifth} .`;
}

/** A gentle bar of bass: root and fifth on the four beats, root-fifth-root-fifth, with room to breathe. */
function lilt(root: string, fifth: string): string {
  return `${root} . . . ${fifth} . . . ${root} . . . ${fifth} . . .`;
}


export const SONGS = {
  /** Bouncy and sunny — the volcanic jungle (levels 1–5). */
  volcano: {
    bpm: 132,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "C5 . E5 . G5 . E5 . C5 . D5 . E5 - - .",
          "F5 . E5 . D5 . C5 . D5 - . . G4 - . .",
          "C5 . E5 . G5 . A5 . G5 . E5 . C5 - . .",
          "D5 . F5 . E5 . D5 . C5 - - - . . . .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "C3 . G2 . C3 . G2 . C3 . G2 . C3 . G2 .",
          "F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 .",
          "C3 . G2 . C3 . G2 . A2 . E3 . A2 . E3 .",
          "F2 . C3 . G2 . D3 . C3 . G2 . C3 . . .",
        ].join(" | "),
      },
      { instrument: "drums", pattern: [DRUMS_BOUNCY, DRUMS_BOUNCY, DRUMS_BOUNCY, DRUMS_BOUNCY].join(" | ") },
    ],
  },

  /** Clanky and sneaky — Rex's Banana Factory (levels 6–10). */
  factory: {
    bpm: 116,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "A4 . . A4 C5 . A4 . E5 . D5 . C5 . B4 .",
          "A4 . . A4 C5 . A4 . G4 - . . E4 - . .",
          "A4 . . A4 C5 . E5 . F5 . E5 . D5 . C5 .",
          "B4 . G4 . A4 - - - . . E4 . A4 - . .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "A2 A2 . A2 . A2 E2 . A2 A2 . A2 . A2 G2 .",
          "F2 F2 . F2 . F2 C2 . G2 G2 . G2 . G2 D2 .",
          "A2 A2 . A2 . A2 E2 . D2 D2 . D2 . D2 A2 .",
          "E2 E2 . E2 . E2 B2 . A2 A2 . A2 . A2 E2 .",
        ].join(" | "),
      },
      { instrument: "drums", pattern: Array(4).fill("k . h h s . h . k k h . s . h h").join(" | ") },
    ],
  },

  /** Fast and urgent — any Rex fight. */
  boss: {
    bpm: 156,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E5 . E5 . G5 . E5 . B5 . A5 . G5 . F#5 .",
          "E5 . E5 . G5 . E5 . D5 - . . B4 - . .",
          "C5 . C5 . E5 . C5 . G5 . F#5 . E5 . D5 .",
          "B4 . D5 . F#5 . A5 . B5 - - - . . . .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
          "E2 . E3 . E2 . E3 . D2 . D3 . D2 . D3 .",
          "C2 . C3 . C2 . C3 . C2 . C3 . C2 . C3 .",
          "B1 . B2 . B1 . B2 . B1 . B2 . B1 . B2 .",
        ].join(" | "),
      },
      { instrument: "drums", pattern: Array(4).fill("k . h . s . h k k . h . s . s s").join(" | ") },
    ],
  },

  /**
   * Crisp and adventurous — World 3, Frozen Peaks. D major, 126 bpm, 8 bars.
   * A (bars 1–4): D · Bm · G · A, a sparkly arpeggio climb with room to breathe.
   * B (bars 5–8): G · A · F#m Bm · Em A, longer notes up high, then an A7
   * run down (A5 G5 E5 C#5) that lands on the opening A4 D5 when it loops.
   */
  peaks: {
    bpm: 126,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "A4 . D5 . F#5 . A5 - - - F#5 . D5 . E5 .",
          "F#5 - - . D5 . B4 - - - . . B4 . D5 .",
          "G5 . F#5 . G5 . B5 - - - A5 . G5 . D5 .",
          "E5 - - - . . A4 . C#5 . E5 . A5 - - .",
          "B5 - . . A5 - . . G5 . D5 . G5 - - .",
          "A5 - . . G5 - . . E5 . C#5 . E5 - - .",
          "C#5 . F#5 . A5 - . . B5 . A5 . F#5 . D5 .",
          "E5 - G5 - B5 - G5 - A5 . G5 . E5 . C#5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "D3 . . A2 D3 . A2 . D3 . . A2 D3 . A2 .",
          "B2 . . F#2 B2 . F#2 . B2 . . F#2 B2 . F#2 .",
          "G2 . . D3 G2 . D3 . G2 . . D3 G2 . D3 .",
          "A2 . . E3 A2 . E3 . A2 . . E3 A2 . C#3 .",
          "G2 . . D3 G2 . D3 . G2 . . D3 G2 . D3 .",
          "A2 . . E3 A2 . E3 . A2 . . E3 A2 . E3 .",
          "F#2 . . C#3 F#2 . C#3 . B2 . . F#2 B2 . F#2 .",
          "E2 . . B2 E2 . B2 . A2 . . E3 A2 . C#3 .",
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [
          ...Array(3).fill("k . h . s . h . k . h . s . h ."),
          "k . h . s . h . k . h . s . s .",
          ...Array(3).fill("k . h . s . h . k . h . s . h ."),
          "k . h . s . h . k . s . s s s s",
        ].join(" | "),
      },
    ],
  },

  /**
   * Tense and slippery — World 3's boss, Banana Split. B minor, 162 bpm, 8 bars.
   * A (bars 1–4): Bm · Bm · G · F#, a driving icy arpeggio over pumping octaves.
   * B (bars 5–8): Bm · Em · G · F#, the "split": each phrase answers itself an
   * octave down (two banana halves), then a cheeky F#–F–F# wobble and C#5
   * pickup back to the top.
   */
  bananaSplit: {
    bpm: 162,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "B4 . D5 . F#5 . B5 . F#5 . D5 . B4 . C#5 .",
          "D5 . . D5 C#5 . B4 . F#5 - - . F#4 - . .",
          "G5 . G5 . D5 . B4 . D5 . E5 . G5 . B5 .",
          "A#5 - - . F#5 - - . C#5 . E5 . F#5 - - .",
          "B5 . F#5 . B5 . . . B4 . F#4 . B4 . . .",
          "G5 . E5 . G5 . . . G4 . E4 . G4 . . .",
          "D5 . E5 . D5 . G5 . B5 . A5 . G5 . E5 .",
          "F#5 . G5 . F#5 . F5 . F#5 - - - A#4 . C#5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "B1 . B2 . B1 . B2 . B1 . B2 . B1 . B2 .",
          "B1 . B2 . B1 . B2 . B1 . B2 . A1 . A2 .",
          "G2 . D3 . G2 . D3 . G2 . D3 . G2 . D3 .",
          "F#2 . C#3 . F#2 . C#3 . F#2 . C#3 . F#2 . C#3 .",
          "B1 . B2 . B1 . B2 . B1 . B2 . B1 . B2 .",
          "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
          "G2 . D3 . G2 . D3 . G2 . D3 . G2 . D3 .",
          "F#2 . C#3 . F#2 . C#3 . F#2 . A#2 . F#2 . C#2 .",
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [
          ...Array(7).fill("k . h k s . h . k . h k s . h h"),
          "k . s . k . s . s s s s s s s s",
        ].join(" | "),
      },
    ],
  },

  /**
   * Sturdy and a little cheeky — the secret Goat Keep. E dorian, 120 bpm, 8 bars.
   * A (bars 1–4): Em · A · Em · D. The motif is a yodel climb, E4 B4 E5, and
   * the dorian C# over A gives it a sunny alpine lift.
   * B (bars 5–8): G · A · Em D · B, bigger leaps up to B5, then a walk down
   * to F#5 that falls back to E4 when it loops. The bass stomps (r . . r).
   */
  goatKeep: {
    bpm: 120,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E4 . . E4 B4 . E5 - D5 . B4 . G4 . A4 .",
          "A4 - . . C#5 . E5 . A5 - - . G5 . E5 .",
          "E5 . . E5 G5 . E5 . B4 . . B4 D5 . B4 .",
          "D5 - - . F#5 . A5 . F#5 . D5 . B4 - - .",
          "G5 . . D5 G5 . B5 - A5 . G5 . D5 . B4 .",
          "A5 - . E5 A5 . C#5 . E5 - . . A4 - . .",
          "B4 . E5 . G5 . B5 . A5 . F#5 . D5 . A4 .",
          "B4 - - . F#4 . A4 . B4 - D5 . F#5 - - .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          stomp("E2", "B2"),
          stomp("A2", "E3"),
          stomp("E2", "B2"),
          stomp("D2", "A2"),
          stomp("G2", "D3"),
          stomp("A2", "E3"),
          "E2 . . E2 B2 . E2 . D2 . . D2 A2 . D2 .",
          stomp("B2", "F#2"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [
          ...Array(3).fill("k . h . s . h . k . k . s . h ."),
          "k . h . s . h . k . k . s . s .",
          ...Array(3).fill("k . h . s . h . k . k . s . h ."),
          "k . h . s . h . k . k . s . s s",
        ].join(" | "),
      },
    ],
  },

  /**
   * Heavy and dramatic — the Goat King's throne room. E minor, 160 bpm, 8 bars.
   * Opens on the Keep's yodel climb (E4 B4 E5), sped up over a galloping bass
   * (a ram charge). Em · Em · C · D, then octave "scream" leaps (E5 E4 E5 E4),
   * C · Am B, and a B major run (D#5) that charges back to the top.
   */
  goatKing: {
    bpm: 160,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E4 . B4 . E5 . . E5 D5 . B4 . E5 . G5 .",
          "G5 - F#5 - E5 . B4 - - . E5 - - . G4 .",
          "C5 . G4 . C5 . E5 - G5 - - . E5 . C5 .",
          "D5 - A4 . D5 . F#5 . A5 - - - F#5 - - .",
          "E5 . E4 . E5 . E4 . G5 - - . G4 . B4 .",
          "C5 . C4 . C5 . C4 . E5 - - . G4 . C5 .",
          "A4 . C5 . E5 . A5 . B5 - - . A5 . F#5 .",
          "D#5 . F#5 . B5 - - . A5 . G5 . F#5 - - .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          gallop("E2", "E3"),
          gallop("E2", "E3"),
          gallop("C2", "C3"),
          gallop("D2", "D3"),
          gallop("E2", "E3"),
          gallop("C2", "C3"),
          "A1 . A1 A1 A2 - - . B1 . B1 B1 B2 - - .",
          gallop("B1", "B2"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [
          ...Array(7).fill("k . h k s . h . k . h k s . h h"),
          "k . s . k . s . k s k s s s s s",
        ].join(" | "),
      },
    ],
  },

  /**
   * Beachy and bouncy — World 4, the Lagoon. C major, 112 bpm, 8 bars.
   * A (bars 1–4): C · F · C · G. B (bars 5–8): F · C · G · G. The lead is all
   * short one-step notes on a calypso 3-3-2 lilt, so the square wave plays
   * like marimba or steel drum; the bass lilts to match and the drums shuffle
   * on off-beat hats. Bar 8 climbs down to G4 to land back on the opening E5.
   */
  lagoon: {
    bpm: 112,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E5 . . G5 . . A5 . G5 . . E5 . D5 C5 .",
          "A5 . . C6 . . A5 . F5 . . A5 . G5 F5 .",
          "G5 . . E5 . . G5 . C6 . . G5 . E5 D5 .",
          "D5 . . G5 . . B5 . A5 . . G5 . . . .",
          "C6 . . A5 . . F5 . A5 . . C6 . A5 G5 .",
          "E5 . . G5 . . E5 . D5 . . C5 . D5 E5 .",
          "B5 . . A5 . . G5 . D5 . . G5 . A5 B5 .",
          "A5 . . G5 . . F5 . D5 . . B4 . G4 . .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          calypso("C3", "G2"),
          calypso("F2", "C3"),
          calypso("C3", "G2"),
          calypso("G2", "D3"),
          calypso("F2", "C3"),
          calypso("C3", "G2"),
          calypso("G2", "D3"),
          calypso("G2", "D3"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [...Array(7).fill("k . h h . h s . k . h h . h s h"), "k . h h . h s . k . s . s s s s"].join(" | "),
      },
    ],
  },
  /**
   * Breezy and airy — World 5, the Sky. F major, 108 bpm, 8 bars.
   * A (bars 1–4): F · Dm · Bb · C. B (bars 5–8): F · Am · Bb · C. The lead is
   * mostly long held notes (clouds drifting by) with little skips between
   * them; the Bb chords lift it (F lydian). The bass is a slow root-fifth
   * rock and the drums stay soft. Bar 8 walks down to G5 and lands back on
   * the opening A5 when it loops.
   */
  sky: {
    bpm: 108,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "A5 - - . C6 - - . A5 . G5 . F5 - - .",
          "F5 - - . A5 - - . D5 . F5 . A5 - - .",
          "D5 . F5 . Bb5 - - . F5 . A5 . D5 - - .",
          "C6 - - . G5 - - . E5 . G5 . C5 - - .",
          "A5 . C6 . A5 . G5 . A5 - - . C6 - - .",
          "E5 . A5 . C6 - - . B5 . A5 . E5 - - .",
          "D5 . F5 . Bb5 - A5 . F5 - - . D5 . F5 .",
          "G5 - - . E5 . D5 . C5 . D5 . E5 . G5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          lilt("F2", "C3"),
          lilt("D3", "A2"),
          lilt("Bb2", "F2"),
          lilt("C3", "G2"),
          lilt("F2", "C3"),
          lilt("A2", "E3"),
          lilt("Bb2", "F2"),
          lilt("C3", "G2"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [...Array(7).fill("k . h . . . h . . . h . s . h ."), "k . h . . . h . k . h . s . s s"].join(" | "),
      },
    ],
  },

  /**
   * Dreamy and swirling — Starry Encore (world 4-B, Sunflowers and Starry
   * Night). An original waltzing-feel tune in D major, 104 bpm, 8 bars:
   * D · Bm · G · A · D · F#m · G · A. The lead rolls up and down the chord
   * like a brush stroke circling a star; the bass breathes on the beats.
   */
  starryEncore: {
    bpm: 104,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "D5 . F#5 . A5 - - . F#5 . A5 . B5 . A5 .",
          "F#5 - - . D5 . F#5 . B5 - - . A5 . F#5 .",
          "G5 . B5 . D5 . G5 . B5 - - . A5 . G5 .",
          "A5 - - . E5 . C#5 . E5 - - - . . . .",
          "D5 . F#5 . A5 . F#5 . D5 . E5 . F#5 - - .",
          "C#5 . F#5 . A5 - - . G#5 . F#5 . C#5 . . .",
          "B4 . D5 . G5 - - . E5 . D5 . B4 . D5 .",
          "C#5 . E5 . A5 - - . G5 . E5 . C#5 . E5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          lilt("D2", "A2"),
          lilt("B1", "F#2"),
          lilt("G2", "D3"),
          lilt("A2", "E3"),
          lilt("D2", "A2"),
          lilt("F#2", "C#3"),
          lilt("G2", "D3"),
          lilt("A2", "E3"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [...Array(7).fill("k . . . h . . . s . . . h . h ."), "k . . . h . . . s . h . s . s s"].join(" | "),
      },
    ],
  },

  /**
   * Big and dramatic — the final boss, Sky Rex. Rex's theme remixed: E minor,
   * 168 bpm, 8 bars. Bars 1–4 are Rex's own tune (his stomping octave bass
   * included), Em · Em · C · B. Bars 5–8 are the remix: the melody climbs
   * higher (to C6) over a galloping bass, Em · C · Am · B, and a D#5 leading
   * note pulls it back to the opening E5.
   */
  finalBoss: {
    bpm: 168,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E5 . E5 . G5 . E5 . B5 . A5 . G5 . F#5 .",
          "E5 . E5 . G5 . E5 . D5 - . . B4 - . .",
          "C5 . C5 . E5 . C5 . G5 . F#5 . E5 . D5 .",
          "B4 . D5 . F#5 . A5 . B5 - - - . . . .",
          "B5 - - . E5 . G5 . B5 - - . C6 - B5 .",
          "C6 - - . E5 . G5 . C6 - - . G5 - A5 .",
          "A5 - - . A5 . C6 - B5 - A5 - G5 - F#5 .",
          "D#5 - - . B5 - - . A5 . G5 . F#5 - D#5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 .",
          "E2 . E3 . E2 . E3 . E2 - - - E3 . E2 .",
          "C2 . C3 . C2 . C3 . C2 - - - C3 . C2 .",
          "B1 . B2 . B1 . B2 . B1 - - - B2 . B1 .",
          gallop("E2", "E3"),
          gallop("C2", "C3"),
          gallop("A1", "A2"),
          gallop("B1", "B2"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [...Array(7).fill("k . h . s . h . k . h . s . h h"), "k . s . k . s . k s k s s s s s"].join(" | "),
      },
    ],
  },

  /**
   * Warm and a little sentimental — the ending: the Golden Egg, then the
   * credits. C major, 92 bpm, 8 bars. A (bars 1–4): C · G · Am · F, a gentle
   * rising melody that stays on long notes. B (bars 5–8): F · G · F · C, it
   * reaches up to C6 and then settles home. A slow root-fifth bass and a soft
   * heartbeat of drums; bar 8 resolves to E5 and loops back to the start.
   */
  ending: {
    bpm: 92,
    tracks: [
      {
        instrument: "lead",
        pattern: [
          "E5 - - . G5 - - . C6 - - - B5 . A5 .",
          "G5 - - . D5 . G5 . B5 - - - A5 - G5 .",
          "A5 - - . E5 . A5 . C6 - - - B5 - A5 .",
          "A5 - - . G5 . F5 . A5 - - - G5 - - .",
          "C6 - - - A5 - - . F5 . A5 . C6 - - .",
          "B5 - - - G5 - - . D5 . G5 . B5 - - .",
          "A5 - - . C6 - B5 . A5 - G5 . F5 - - .",
          "G5 - - . E5 . D5 . C5 - - - D5 . E5 .",
        ].join(" | "),
      },
      {
        instrument: "bass",
        pattern: [
          lilt("C3", "G2"),
          lilt("G2", "D3"),
          lilt("A2", "E3"),
          lilt("F2", "C3"),
          lilt("F2", "C3"),
          lilt("G2", "D3"),
          lilt("F2", "C3"),
          lilt("C3", "G2"),
        ].join(" | "),
      },
      {
        instrument: "drums",
        pattern: [...Array(7).fill("k . . . . . h . . . k . s . h ."), "k . . . h . . . k . h . s . s s"].join(" | "),
      },
    ],
  },
  /** The concert song: hard rock, played by the rock band (encoreSong.ts). Played once: the concert scene stops it. */
  encore: ENCORE_SONG,
} satisfies Record<string, Song>;

export type SongId = keyof typeof SONGS;

export function songForLevel(theme: Theme): SongId {
  // Goat Keep's levels; the Goat King's own theme ("goatKing") waits for the boss.
  // The ship arena's theme ("ship") is a boss fight: Boss.ts plays the boss tune once the gate closes;
  // before that (the dock walk) it plays the Lagoon tune.
  if (theme === "lagoon" || theme === "ship") return "lagoon";
  // World 5 (Milestone 7). Sky Rex's level asks for FINAL_BOSS_SONG itself, the way the ship fight keeps the boss tune.
  // The airship (Sky Rex's level) plays it for the run-up along the deck, before the fight.
  if (theme === "sky" || theme === "airship") return "sky";
  // Starry Encore has its own tune (the encore song is saved for the concert).
  if (theme === "sunflowers" || theme === "starry") return "starryEncore";
  return theme === "factory" ? "factory" : theme === "peaks" ? "peaks" : theme === "keep" ? "goatKeep" : "volcano";
}

/** The notes of a song's first play-through that have begun by `t` seconds and are still sounding (a drum is over as soon as it's hit). */
export function ringingAt(song: Song, t: number): NoteEvent[] {
  if (t <= 0) return [];
  return songEvents(song, 0, t).filter((e) => e.instrument !== "drums" && e.time + e.duration > t);
}
