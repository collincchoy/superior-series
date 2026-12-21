import { describe, it, expect } from "vitest";
import { noteToFreq, parsePattern, SONGS, songForLevel, stepSeconds, type Song } from "../../lib/arni/audio/music.js";

const ID = "starryEncore";

function song(): Song {
  return (SONGS as Record<string, Song>)[ID];
}

function steps(pattern: string): number {
  return pattern.replace(/\|/g, " ").trim().split(/\s+/).length;
}

function track(instrument: Song["tracks"][number]["instrument"]): string {
  const t = song().tracks.find((x) => x.instrument === instrument);
  if (!t) throw new Error(`no ${instrument} track`);
  return t.pattern;
}

function semis(note: string): number {
  return Math.round(12 * Math.log2(noteToFreq(note) / 440));
}

describe("Starry Encore (world 4-B) music", () => {
  it("both 4-B levels play their own tune, not the Sky's or the concert's", () => {
    expect(songForLevel("sunflowers")).toBe(ID);
    expect(songForLevel("starry")).toBe(ID);
  });

  it("has a lead, a bass and drums, every track the same whole number of bars", () => {
    expect(song().tracks.map((t) => t.instrument).sort()).toEqual(["bass", "drums", "lead"]);
    const lengths = song().tracks.map((t) => steps(t.pattern));
    expect(new Set(lengths).size).toBe(1);
    expect(lengths[0] % 16).toBe(0);
    for (const t of song().tracks) for (const b of t.pattern.split("|")) expect(steps(b)).toBe(16);
  });

  it("notes parse, drums use only k/s/h, lead C4–C6 and bass A1–E3", () => {
    for (const n of parsePattern(track("drums"))) expect(["k", "s", "h"]).toContain(n.note);
    for (const n of parsePattern(track("lead"))) {
      expect(semis(n.note)).toBeGreaterThanOrEqual(semis("C4"));
      expect(semis(n.note)).toBeLessThanOrEqual(semis("C6"));
    }
    for (const n of parsePattern(track("bass"))) {
      expect(semis(n.note)).toBeGreaterThanOrEqual(semis("A1"));
      expect(semis(n.note)).toBeLessThanOrEqual(semis("E3"));
    }
  });

  it("is a dreamy level-tune pace that loops in 5–30 seconds", () => {
    expect(song().bpm).toBeGreaterThanOrEqual(96);
    expect(song().bpm).toBeLessThanOrEqual(120);
    const secs = steps(track("lead")) * stepSeconds(song());
    expect(secs).toBeGreaterThanOrEqual(5);
    expect(secs).toBeLessThanOrEqual(30);
  });

  it("is its own tune: its lead differs from every other song's", () => {
    for (const [other, s] of Object.entries(SONGS as Record<string, Song>)) {
      if (other === ID) continue;
      const lead = s.tracks.find((t) => t.instrument === "lead");
      expect(lead?.pattern, other).not.toBe(track("lead"));
    }
  });
});
