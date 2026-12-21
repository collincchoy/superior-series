import { describe, it, expect } from "vitest";
import { SONGS, noteToFreq, parsePattern, songEvents, stepSeconds, type Song, type NoteEvent } from "../../lib/arni/audio/music.js";
import { ENCORE_CHART, ENCORE_BEATS } from "../../lib/arni/encoreChart.js";
import { validateChart } from "../../lib/arni/rhythm.js";

const song: Song = SONGS.encore;
const steps = song.tracks[0].pattern.replace(/\|/g, " ").trim().split(/\s+/).length;
const BAR = 16;
const bars = steps / BAR;
const barSec = BAR * stepSeconds(song);

const sections = { intro: [0, 4], verse: [4, 12], pre: [12, 16], chorus: [16, 24], riff: [24, 28], breakdown: [28, 32], chorus2: [32, 40], outro: [40, 44] } as const;

function inBars(events: NoteEvent[], [a, b]: readonly [number, number]): NoteEvent[] {
  return events.filter((e) => e.time >= a * barSec - 1e-9 && e.time < b * barSec - 1e-9);
}
const midi = (n: string): number => 12 * Math.log2(noteToFreq(n) / 440) + 69;
const meanPitch = (ev: NoteEvent[]): number => ev.reduce((s, e) => s + midi(e.note), 0) / ev.length;
const all = songEvents(song, 0, bars * barSec);
/** Only the melody track (the first lead), not the rhythm guitar. */
const melodyOnly = songEvents({ bpm: song.bpm, tracks: [song.tracks[0]] }, 0, bars * barSec);
const melody = (ev: NoteEvent[]) => ev;

describe("encore (the concert song)", () => {
  it("is a 140 bpm hard-rock tune about 75 seconds long: 44 bars", () => {
    expect(song.bpm).toBe(140);
    expect(bars).toBe(44);
    expect(bars * barSec).toBeGreaterThan(73);
    expect(bars * barSec).toBeLessThan(78);
  });

  it("every track is the same length and every note is valid", () => {
    for (const t of song.tracks) {
      expect(t.pattern.replace(/\|/g, " ").trim().split(/\s+/).length).toBe(steps);
      if (t.instrument !== "drums") for (const n of parsePattern(t.pattern)) expect(() => noteToFreq(n.note)).not.toThrow();
    }
  });

  it("the first track is the melody lead; there is a bass and drums", () => {
    expect(song.tracks[0].instrument).toBe("lead");
    expect(song.tracks.some((t) => t.instrument === "bass")).toBe(true);
    expect(song.tracks.some((t) => t.instrument === "drums")).toBe(true);
  });

  it("the chorus lifts: its lead sits higher than the verse's, and the chorus is fuller than the verse", () => {
    const lead = (r: readonly [number, number]) => inBars(melodyOnly, r);
    expect(meanPitch(lead(sections.chorus))).toBeGreaterThan(meanPitch(lead(sections.verse)) + 3);
    expect(inBars(all, sections.chorus).length).toBeGreaterThan(inBars(all, sections.verse).length * 1.5);
  });

  it("the chorus has long held lead notes (half a bar or more)", () => {
    const long = inBars(melodyOnly, sections.chorus).filter((e) => e.duration >= barSec / 2 - 1e-9);
    expect(long.length).toBeGreaterThanOrEqual(4);
  });

  it("the pre-chorus ends in a snare roll", () => {
    const lastBar = inBars(all, [15, 16]).filter((e) => e.instrument === "drums" && e.note === "s");
    expect(lastBar.length).toBeGreaterThanOrEqual(8);
  });

  it("the breakdown is half-time: far fewer kicks and snares than a riff section", () => {
    const hits = (r: readonly [number, number]) => inBars(all, [r[0], r[1] - 1]).filter((e) => e.instrument === "drums").length;
    expect(hits(sections.breakdown)).toBeLessThan(hits(sections.riff) * 0.6);
  });

  it("the riff sections drive on 8th-note chugs in the bass", () => {
    const bass = inBars(all, sections.riff).filter((e) => e.instrument === "bass");
    expect(bass.length).toBeGreaterThanOrEqual(4 * 8);
  });

  it("ends on a held final chord: the last two bars have a lead note held at least a bar, and nothing after it starts late", () => {
    const tail = inBars(all, [42, 44]);
    const held = tail.find((e) => e.instrument === "lead" && e.duration >= barSec);
    expect(held).toBeDefined();
    expect(tail.filter((e) => e.instrument !== "drums" && e.time > 42 * barSec + 0.01).length).toBe(0);
  });

  it("is in E minor to start, and the chorus is in the relative major (G)", () => {
    const first = melody(melodyOnly).filter((e) => e.time < 4 * barSec);
    expect(first.some((e) => e.note.startsWith("E"))).toBe(true);
    const bass = inBars(all, [16, 17]).filter((e) => e.instrument === "bass")[0];
    expect(bass.note.startsWith("G")).toBe(true);
  });

  it("its melody is its own (not copied from another song)", () => {
    const m = (s: Song) => parsePattern(s.tracks[0].pattern).map((n) => n.note).join(" ");
    for (const [id, other] of Object.entries(SONGS)) if (id !== "encore") expect(m(song)).not.toBe(m(other as Song));
  });
});

describe("ENCORE_CHART", () => {
  it("fits the song's length and passes validation", () => {
    expect(ENCORE_BEATS).toBe(bars * 4);
    expect(validateChart(ENCORE_CHART, ENCORE_BEATS)).toEqual([]);
    expect(ENCORE_CHART.bpm).toBe(song.bpm);
  });

  it("has a kid-friendly number of notes (one every ~1.5 beats at most: 80-160)", () => {
    expect(ENCORE_CHART.notes.length).toBeGreaterThanOrEqual(80);
    expect(ENCORE_CHART.notes.length).toBeLessThanOrEqual(160);
  });

  it("uses all three lanes, and has a few two-lane moments", () => {
    expect(new Set(ENCORE_CHART.notes.map((n) => n.lane)).size).toBe(3);
    const beats = ENCORE_CHART.notes.map((n) => n.beat);
    const pairs = beats.filter((b, i) => i > 0 && beats[i - 1] === b).length;
    expect(pairs).toBeGreaterThanOrEqual(3);
    expect(pairs).toBeLessThanOrEqual(16);
  });

  it("is calmer in the breakdown than in the chorus", () => {
    const count = (a: number, b: number) => ENCORE_CHART.notes.filter((n) => n.beat >= a * 4 && n.beat < b * 4).length;
    expect(count(28, 32)).toBeLessThan(count(16, 20));
  });

  it("starts after the count-in and leaves the final chord clear", () => {
    expect(ENCORE_CHART.notes[0].beat).toBeGreaterThanOrEqual(4);
    expect(ENCORE_CHART.notes[ENCORE_CHART.notes.length - 1].beat).toBeLessThan(42 * 4 + 4);
  });
});
