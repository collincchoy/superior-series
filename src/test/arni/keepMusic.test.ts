import { describe, it, expect } from "vitest";
import { noteToFreq, parsePattern, songEvents, SONGS, stepSeconds, type Song } from "../../lib/arni/audio/music.js";

/** Goat Keep music: the level theme and the Goat King boss theme (not wired to levels yet). */
const KEEP = ["goatKeep", "goatKing"] as const;

function steps(pattern: string): number {
  return pattern.replace(/\|/g, " ").trim().split(/\s+/).length;
}

function song(id: string): Song {
  return (SONGS as Record<string, Song>)[id];
}

function track(s: Song, instrument: Song["tracks"][number]["instrument"]): string {
  const t = s.tracks.find((x) => x.instrument === instrument);
  if (!t) throw new Error(`no ${instrument} track`);
  return t.pattern;
}

/** The note sounding on a track at a step (a held note still counts), or null. */
function soundingAt(pattern: string, step: number): string | null {
  for (const n of parsePattern(pattern)) if (step >= n.step && step < n.step + n.steps) return n.note;
  return null;
}

function semis(note: string): number {
  return Math.round(12 * Math.log2(noteToFreq(note) / 440));
}

describe("Goat Keep music", () => {
  it("has a Goat Keep level tune and a Goat King boss theme", () => {
    for (const id of KEEP) expect(song(id)).toBeDefined();
  });

  for (const id of KEEP) {
    describe(id, () => {
      it("has a lead, a bass and drums", () => {
        expect(song(id).tracks.map((t) => t.instrument).sort()).toEqual(["bass", "drums", "lead"]);
      });

      it("every track is the same whole number of bars", () => {
        const lengths = song(id).tracks.map((t) => steps(t.pattern));
        expect(new Set(lengths).size).toBe(1);
        expect(lengths[0] % 16).toBe(0);
      });

      it("bar dividers sit every 16 steps", () => {
        for (const t of song(id).tracks) {
          for (const bar of t.pattern.split("|")) expect(steps(bar)).toBe(16);
        }
      });

      it("every note parses and drums only use k/s/h", () => {
        for (const t of song(id).tracks) {
          for (const n of parsePattern(t.pattern)) {
            if (t.instrument === "drums") expect(["k", "s", "h"]).toContain(n.note);
            else expect(() => noteToFreq(n.note)).not.toThrow();
          }
        }
      });

      it("the lead stays in a comfortable range (C4–C6), the bass low (A1–E3)", () => {
        for (const t of song(id).tracks) {
          if (t.instrument === "drums") continue;
          const [lo, hi] = t.instrument === "lead" ? ["C4", "C6"] : ["A1", "E3"];
          for (const n of parsePattern(t.pattern)) {
            expect(noteToFreq(n.note)).toBeGreaterThanOrEqual(noteToFreq(lo) - 1e-6);
            expect(noteToFreq(n.note)).toBeLessThanOrEqual(noteToFreq(hi) + 1e-6);
          }
        }
      });

      it("loops at a reasonable length (4–16 bars, 5–30 seconds)", () => {
        const s = song(id);
        const bars = steps(s.tracks[0].pattern) / 16;
        expect(bars).toBeGreaterThanOrEqual(4);
        expect(bars).toBeLessThanOrEqual(16);
        const seconds = steps(s.tracks[0].pattern) * stepSeconds(s);
        expect(seconds).toBeGreaterThanOrEqual(5);
        expect(seconds).toBeLessThanOrEqual(30);
      });

      it("no two notes on one track overlap, across a loop boundary too", () => {
        const s = song(id);
        const loop = steps(s.tracks[0].pattern) * stepSeconds(s);
        const evs = songEvents(s, 0, loop * 2);
        for (const inst of ["lead", "bass", "drums"] as const) {
          const mine = evs.filter((e) => e.instrument === inst);
          for (let i = 1; i < mine.length; i++) {
            expect(mine[i - 1].time + mine[i - 1].duration).toBeLessThanOrEqual(mine[i].time + 1e-9);
          }
        }
      });

      it("lead and bass never clash a minor second (or minor ninth) on a beat", () => {
        const s = song(id);
        const lead = track(s, "lead");
        const bass = track(s, "bass");
        for (let step = 0; step < steps(lead); step += 4) {
          const a = soundingAt(lead, step);
          const b = soundingAt(bass, step);
          if (!a || !b) continue;
          const interval = (((semis(a) - semis(b)) % 12) + 12) % 12;
          expect({ step, a, b, clash: interval === 1 || interval === 11 }).toEqual({ step, a, b, clash: false });
        }
      });

      it("the loop starts on a downbeat with lead, bass and kick", () => {
        for (const t of song(id).tracks) expect(parsePattern(t.pattern)[0].step).toBe(0);
        expect(parsePattern(track(song(id), "drums"))[0].note).toBe("k");
      });
    });
  }

  it("each is its own tune (no lead melody copied from another song, even re-spaced)", () => {
    const melody = (id: string): string => parsePattern(track(song(id), "lead")).map((n) => n.note).join(" ");
    const others = (Object.keys(SONGS) as string[]).filter((id) => KEEP.indexOf(id as (typeof KEEP)[number]) < 0);
    for (const id of KEEP) {
      for (const other of others) expect(melody(id), `${id} vs ${other}`).not.toBe(melody(other));
    }
    expect(melody("goatKeep")).not.toBe(melody("goatKing"));
  });

  it("Goat Keep marches at a steady level pace; the Goat King is boss-fast", () => {
    expect(song("goatKeep").bpm).toBeGreaterThanOrEqual(110);
    expect(song("goatKeep").bpm).toBeLessThanOrEqual(SONGS.volcano.bpm);
    expect(song("goatKing").bpm).toBeGreaterThanOrEqual(SONGS.boss.bpm);
    expect(song("goatKing").bpm).toBeLessThanOrEqual(176);
    expect(song("goatKing").bpm).toBeGreaterThan(song("goatKeep").bpm);
  });

  it("the Goat King's tune grows from the Keep's motif: same key and the same opening leap (E4 B4 E5)", () => {
    const opening = (id: string) => parsePattern(track(song(id), "lead")).map((n) => n.note).filter((n, i, all) => i === 0 || n !== all[i - 1]).slice(0, 3);
    expect(opening("goatKeep")).toEqual(["E4", "B4", "E5"]);
    expect(opening("goatKing")).toEqual(opening("goatKeep"));
    const root = (id: string) => ((semis(parsePattern(track(song(id), "bass"))[0].note) % 12) + 12) % 12;
    expect(root("goatKing")).toBe(root("goatKeep"));
  });

  it("the Keep has yodel-ish leaps: at least four jumps of a fifth or more in its lead", () => {
    const notes = parsePattern(track(song("goatKeep"), "lead")).map((n) => semis(n.note));
    let leaps = 0;
    for (let i = 1; i < notes.length; i++) if (Math.abs(notes[i] - notes[i - 1]) >= 7) leaps++;
    expect(leaps).toBeGreaterThanOrEqual(4);
  });

  it("fits the mix: no busier per second than the busiest existing song, track by track", () => {
    const perSecond = (s: Song, inst: Song["tracks"][number]["instrument"]) =>
      parsePattern(track(s, inst)).length / (steps(s.tracks[0].pattern) * stepSeconds(s));
    const existing = ["volcano", "factory", "boss", "peaks", "bananaSplit"];
    for (const inst of ["lead", "bass", "drums"] as const) {
      const busiest = Math.max(...existing.map((id) => perSecond(song(id), inst)));
      for (const id of KEEP) expect(perSecond(song(id), inst)).toBeLessThanOrEqual(busiest + 1e-9);
    }
  });
});
