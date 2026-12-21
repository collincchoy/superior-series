import { describe, it, expect } from "vitest";
import { SONGS, noteToFreq, parsePattern, songEvents, stepSeconds, type Instrument, type NoteEvent, type Song } from "../../lib/arni/audio/music.js";
import { ENCORE_SECTIONS, type EncoreSection } from "../../lib/arni/audio/encoreSong.js";
import { ENCORE_BEATS, ENCORE_CHART } from "../../lib/arni/encoreChart.js";
import { validateChart } from "../../lib/arni/rhythm.js";

const song: Song = SONGS.encore;
const count = (p: string) => p.replace(/\|/g, " ").trim().split(/\s+/).length;
const BAR = 16;
const bars = count(song.tracks[0].pattern) / BAR;
const barSec = BAR * stepSeconds(song);
const all = songEvents(song, 0, bars * barSec);

const inSection = (s: EncoreSection, only?: Instrument): NoteEvent[] => {
  const [a, b] = ENCORE_SECTIONS[s];
  return all.filter((e) => e.time >= a * barSec - 1e-6 && e.time < b * barSec - 1e-6 && (!only || e.instrument === only));
};
const perBar = (s: EncoreSection, ev: NoteEvent[]) => ev.length / (ENCORE_SECTIONS[s][1] - ENCORE_SECTIONS[s][0]);
const hz = (e: NoteEvent) => noteToFreq(e.note);

describe("encore (the concert song): a hard-rock band, not a chiptune", () => {
  it("is a mid-tempo anthem, 80 to 90 seconds long", () => {
    expect(song.bpm).toBe(104);
    expect(bars * barSec).toBeGreaterThan(80);
    expect(bars * barSec).toBeLessThan(90);
  });

  it("is the one song played by the rock band; every other tune keeps its chip sound", () => {
    expect(song.kit).toBe("rock");
    for (const [id, s] of Object.entries(SONGS) as [string, Song][]) if (id !== "encore") expect(s.kit, id).toBeUndefined();
  });

  it("every track is the same length", () => {
    for (const t of song.tracks) expect(count(t.pattern)).toBe(bars * BAR);
  });

  it("has rhythm guitar (open and palm-muted), clean guitar, lead, bass, drums, a pad and the crowd singing", () => {
    const got = new Set(song.tracks.map((t) => t.instrument));
    for (const i of ["guitar", "mute", "clean", "lead", "bass", "drums", "pad", "voices"] as const) expect(got.has(i), i).toBe(true);
  });

  it("is tuned to drop D: the riff's lowest guitar note is D2 and nothing goes below it", () => {
    const g = all.filter((e) => e.instrument === "guitar" || e.instrument === "mute");
    expect(Math.min(...g.map(hz))).toBeCloseTo(noteToFreq("D2"), 3);
    expect(inSection("intro", "mute").filter((e) => e.note === "D2").length).toBeGreaterThan(8);
  });

  it("nothing is shrill: the lead stays in a singer's range (D5 at most), chords below D3", () => {
    for (const e of all) if (e.instrument === "lead" || e.instrument === "clean") expect(hz(e), e.note).toBeLessThanOrEqual(noteToFreq("D5") + 0.01);
    for (const e of all) if (e.instrument === "guitar") expect(hz(e), e.note).toBeLessThanOrEqual(noteToFreq("D3") + 0.01);
  });

  it("the verse holds back: clean guitar, no wall of chords; the chorus opens up", () => {
    expect(inSection("verse", "clean").length).toBeGreaterThan(20);
    expect(perBar("verse", inSection("verse", "guitar"))).toBeLessThan(1);
    expect(perBar("chorus", inSection("chorus", "guitar"))).toBeGreaterThanOrEqual(3);
    expect(inSection("verse", "voices").length).toBe(0);
    expect(inSection("chorus", "voices").length).toBeGreaterThan(8);
    const mean = (s: EncoreSection) => inSection(s, "lead").reduce((n, e) => n + hz(e), 0) / inSection(s, "lead").length;
    expect(mean("chorus")).toBeGreaterThan(mean("verse"));
  });

  it("the backbeat: a snare on 2 and 4 in every chorus bar", () => {
    const [a, b] = ENCORE_SECTIONS.chorus;
    const snares = inSection("chorus", "drums").filter((e) => e.note === "s").map((e) => Math.round((e.time / barSec) * 16));
    for (let i = a; i < b; i++) for (const beat of [4, 12]) expect(snares, `bar ${i}`).toContain(i * 16 + beat);
  });

  it("opens small: a clean hook on its own before the band crashes in", () => {
    const first = all.filter((e) => e.time < 1.5 * barSec);
    expect(first.some((e) => e.instrument === "clean")).toBe(true);
    expect(first.some((e) => e.instrument === "guitar" || e.instrument === "mute" || e.instrument === "drums")).toBe(false);
  });

  it("holds its breath before the first chorus: the band stops for the last beat of the build", () => {
    const end = ENCORE_SECTIONS.chorus[0] * barSec;
    const beat = barSec / 4;
    const starts = all.filter((e) => e.time >= end - beat - 1e-6 && e.time < end - 1e-6);
    expect(starts).toEqual([]);
  });

  it("struggle to uplift: the verse starts on D minor, the chorus on B flat, and the last chord is F major", () => {
    const root = (bar: number) => all.filter((e) => e.instrument === "bass" && Math.abs(e.time - bar * barSec) < 1e-6)[0].note;
    expect(root(ENCORE_SECTIONS.verse[0])).toMatch(/^D\d/);
    expect(root(ENCORE_SECTIONS.chorus[0])).toMatch(/^Bb/);
    const last = all.filter((e) => e.time >= (bars - 1) * barSec - 1e-6);
    expect(last.filter((e) => e.instrument === "guitar").map((e) => e.note)).toEqual(["F2"]);
    expect(last.filter((e) => e.instrument === "voices").map((e) => e.note)).toEqual(["A4"]); // the major third
    expect(last.filter((e) => e.instrument === "guitar")[0].duration).toBeCloseTo(barSec, 6);
  });

  it("the final chorus tops the first: it starts stripped back, then goes higher and fuller", () => {
    const top = (s: EncoreSection) => Math.max(...inSection(s, "lead").map(hz));
    expect(top("chorus2")).toBeGreaterThan(top("chorus"));
    const [a] = ENCORE_SECTIONS.chorus2;
    const loud = (from: number, to: number) => all.filter((e) => e.instrument === "guitar" && e.time >= from * barSec - 1e-6 && e.time < to * barSec - 1e-6).length;
    expect(loud(a, a + 2)).toBe(0);
    expect(loud(a + 2, a + 8)).toBeGreaterThan(18);
    expect(inSection("chorus2", "lead").length).toBeGreaterThan(inSection("chorus", "lead").length * 1.3); // the harmony
  });

  it("the breakdown is half-time: the snare lands on 3", () => {
    const [a] = ENCORE_SECTIONS.breakdown;
    const first = inSection("breakdown", "drums").filter((e) => e.note === "s" && e.time < (a + 1) * barSec - 1e-6);
    expect(first.map((e) => Math.round((e.time / barSec) * 16) - a * 16)).toEqual([8]);
  });

  it("its melody is its own", () => {
    const m = (s: Song) => parsePattern(s.tracks[0].pattern).map((n) => n.note).join(" ");
    for (const [id, other] of Object.entries(SONGS)) if (id !== "encore") expect(m(song)).not.toBe(m(other as Song));
  });
});

describe("ENCORE_CHART", () => {
  const n = ENCORE_CHART.notes;
  const inBars = (s: EncoreSection) => n.filter((x) => x.beat >= ENCORE_SECTIONS[s][0] * 4 && x.beat < ENCORE_SECTIONS[s][1] * 4);

  it("fits the song and is playable", () => {
    expect(ENCORE_BEATS).toBe(bars * 4);
    expect(ENCORE_CHART.bpm).toBe(song.bpm);
    expect(validateChart(ENCORE_CHART, ENCORE_BEATS)).toEqual([]);
  });

  it("every strum is a note of Arni's own part (the lead or a big chord)", () => {
    const step = stepSeconds(song);
    const heard = new Set(all.filter((e) => e.instrument === "lead" || e.instrument === "guitar").map((e) => Math.round(e.time / step)));
    for (const x of n) expect(heard.has(Math.round(x.beat * 4)), `beat ${x.beat}`).toBe(true);
  });

  it("has a kid-friendly number of notes, with long ones among them", () => {
    expect(n.length).toBeGreaterThanOrEqual(65);
    expect(n.length).toBeLessThanOrEqual(100);
    expect(n.filter((x) => x.hold).length).toBeGreaterThanOrEqual(10);
  });

  it("starts gently: the whole intro is on the lane Arni starts on, after a bar to look around", () => {
    for (const x of inBars("intro")) expect(x.lane).toBe(1);
    expect(n[0].beat).toBeGreaterThanOrEqual(4);
  });

  it("uses all three lanes, with all-lanes chords saved for big hits", () => {
    for (const lane of [0, 1, 2]) expect(n.filter((x) => x.lane === lane).length).toBeGreaterThan(8);
    const big = n.filter((x) => x.lane === "all").length;
    expect(big).toBeGreaterThanOrEqual(4);
    expect(big).toBeLessThanOrEqual(14);
  });

  it("there is more playing in the chorus than in the verse, long notes counted", () => {
    const busy = (s: EncoreSection) => inBars(s).reduce((sum, x) => sum + 1 + (x.hold || 0), 0) / (ENCORE_SECTIONS[s][1] - ENCORE_SECTIONS[s][0]);
    expect(busy("chorus")).toBeGreaterThan(busy("verse"));
  });

  it("every long note is held for no longer than it sounds", () => {
    const step = stepSeconds(song);
    for (const x of n) {
      if (!x.hold) continue;
      const longest = Math.max(...all.filter((e) => Math.round(e.time / step) === Math.round(x.beat * 4)).map((e) => e.duration));
      expect(x.hold * 4 * step, `beat ${x.beat}`).toBeLessThanOrEqual(longest + 1e-6);
    }
  });
});
