import { describe, it, expect } from "vitest";
import { noteToFreq, parsePattern, songEvents, SONGS, songForLevel, stepSeconds, type Song } from "../../lib/arni/audio/music.js";
import { BOSS_SONGS, FINAL_BOSS_SONG, ENDING_SONG, heardSongs } from "../../lib/arni/decorations.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { levelsInPlay } from "../../lib/arni/level/levels/index.js";

/** Milestone 7 music: the Sky level tune, the final boss (Sky Rex) and the ending. */
const WORLD5 = ["sky", "finalBoss", "ending"] as const;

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

function soundingAt(pattern: string, step: number): string | null {
  for (const n of parsePattern(pattern)) if (step >= n.step && step < n.step + n.steps) return n.note;
  return null;
}

function semis(note: string): number {
  return Math.round(12 * Math.log2(noteToFreq(note) / 440));
}

const melody = (id: string): string => parsePattern(track(song(id), "lead")).map((n) => n.note).join(" ");

const win = (s: SaveData, id: string): SaveData => recordWin(s, id, { coins: 0, eggs: [false, false, false], trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);

describe("Milestone 7 music", () => {
  it("has a Sky tune, a final boss tune and an ending tune", () => {
    for (const id of WORLD5) expect(song(id)).toBeDefined();
  });

  for (const id of WORLD5) {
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

  it("each is its own tune (no lead melody copied from another song)", () => {
    for (const id of WORLD5) {
      for (const other of Object.keys(SONGS)) {
        if (other !== id) expect(melody(id), `${id} vs ${other}`).not.toBe(melody(other));
      }
    }
  });

  it("Sky is breezy and light: a level-tune pace, with a lead that holds a good share of its notes (airy), nothing boss-fast", () => {
    expect(song("sky").bpm).toBeGreaterThanOrEqual(96);
    expect(song("sky").bpm).toBeLessThanOrEqual(SONGS.volcano.bpm);
    const lead = parsePattern(track(song("sky"), "lead"));
    expect(lead.filter((n) => n.steps >= 2).length / lead.length).toBeGreaterThanOrEqual(0.35);
  });

  it("the final boss is Rex's theme remixed: his opening motif in his key, but faster and bigger", () => {
    const opening = (id: string) => parsePattern(track(song(id), "lead")).map((n) => n.note).slice(0, 8);
    expect(opening("finalBoss")).toEqual(opening("boss"));
    expect(song("finalBoss").bpm).toBeGreaterThan(SONGS.boss.bpm);
    expect(song("finalBoss").bpm).toBeLessThanOrEqual(176);
    expect(steps(song("finalBoss").tracks[0].pattern)).toBeGreaterThanOrEqual(steps(SONGS.boss.tracks[0].pattern));
    expect(melody("finalBoss")).not.toBe(melody("boss"));
  });

  it("the ending is warm and unhurried: slower than every level tune, with long held notes", () => {
    for (const id of ["volcano", "factory", "peaks", "lagoon", "goatKeep"]) expect(song("ending").bpm, id).toBeLessThan(song(id).bpm);
    expect(song("ending").bpm).toBeGreaterThanOrEqual(80);
    const lead = parsePattern(track(song("ending"), "lead"));
    expect(lead.filter((n) => n.steps >= 3).length).toBeGreaterThanOrEqual(8);
  });

  it("fits the mix: no busier per second than the busiest existing song, track by track", () => {
    const perSecond = (s: Song, inst: Song["tracks"][number]["instrument"]) =>
      parsePattern(track(s, inst)).length / (steps(s.tracks[0].pattern) * stepSeconds(s));
    const existing = Object.keys(SONGS).filter((id) => WORLD5.indexOf(id as (typeof WORLD5)[number]) < 0);
    for (const inst of ["lead", "bass", "drums"] as const) {
      const busiest = Math.max(...existing.map((id) => perSecond(song(id), inst)));
      for (const id of WORLD5) expect(perSecond(song(id), inst), `${id} ${inst}`).toBeLessThanOrEqual(busiest + 1e-9);
    }
  });
});

describe("which tune plays where (Milestone 7)", () => {
  it("the sky theme plays the Sky tune", () => {
    expect(songForLevel("sky")).toBe("sky");
  });

  it("exports the final boss and ending tunes by id, for Sky Rex's level and the credits", () => {
    expect(FINAL_BOSS_SONG).toBe("finalBoss");
    expect(ENDING_SONG).toBe("ending");
  });

  it("flag-off equivalence: every other theme still plays what it did, and no live level plays a new tune", () => {
    expect(songForLevel("volcano")).toBe("volcano");
    expect(songForLevel("factory")).toBe("factory");
    expect(songForLevel("peaks")).toBe("peaks");
    expect(songForLevel("keep")).toBe("goatKeep");
    expect(songForLevel("lagoon")).toBe("lagoon");
    expect(songForLevel("ship")).toBe("lagoon");
    for (const def of levelsInPlay(false)) expect(WORLD5 as readonly string[], def.id).not.toContain(songForLevel(def.theme));
    expect(BOSS_SONGS.rex).toBe("boss");
  });

  it("the jukebox hears the ending tune once the ending has played (hardUnlocked), not when w5-5 is merely beaten", () => {
    const before = heardSongs(win(emptySave("w1-1"), "w1-1"));
    expect(before).not.toContain("finalBoss");
    expect(before).not.toContain("ending");
    expect(heardSongs(win(win(emptySave("w1-1"), "w1-1"), "w5-5"))).not.toContain("ending");
    const after = heardSongs({ ...win(emptySave("w1-1"), "w1-1"), hardUnlocked: true });
    expect(after).toContain("finalBoss");
    expect(after).toContain("ending");
    expect(after.filter((s) => s === "finalBoss")).toHaveLength(1);
    expect(after.filter((s) => s === "ending")).toHaveLength(1);
  });

  it("Sky Rex's fight tune is the final-boss tune, and the jukebox hears it from BOSS_SONGS like any boss", () => {
    expect(BOSS_SONGS.skyRex).toBe(FINAL_BOSS_SONG);
  });
});
