import { describe, it, expect } from "vitest";
import {
  validateChart,
  noteTime,
  judge,
  matchPress,
  expireMisses,
  newScore,
  applyJudgement,
  stars,
  PERFECT_S,
  GOOD_S,
  type Chart,
  type ChartNote,
} from "../../lib/arni/rhythm.js";

const chart = (notes: ChartNote[], bpm = 120, offset = 0): Chart => ({ bpm, offset, notes });

describe("noteTime", () => {
  it("is offset plus beats at the chart's bpm", () => {
    const c = chart([{ beat: 4, lane: 1 }], 120, 0.5);
    expect(noteTime(c, c.notes[0])).toBeCloseTo(0.5 + 2, 9);
  });
});

describe("validateChart", () => {
  it("accepts a clean chart", () => {
    const c = chart([
      { beat: 0, lane: 0 },
      { beat: 1, lane: 1 },
      { beat: 1.5, lane: 2 },
      { beat: 2, lane: 0 },
    ]);
    expect(validateChart(c, 8)).toEqual([]);
  });

  it("flags notes off the 16th grid", () => {
    expect(validateChart(chart([{ beat: 1.1, lane: 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1.25, lane: 0 }]), 8)).toEqual([]);
  });

  it("flags notes before the start or at/after the end of the song", () => {
    expect(validateChart(chart([{ beat: -1, lane: 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 8, lane: 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 7.75, lane: 0 }]), 8)).toEqual([]);
  });

  it("flags out-of-order notes", () => {
    const c = chart([
      { beat: 2, lane: 0 },
      { beat: 1, lane: 1 },
    ]);
    expect(validateChart(c, 8).some((p) => /order/.test(p))).toBe(true);
  });

  it("flags lanes outside 0-2 and non-integers", () => {
    expect(validateChart(chart([{ beat: 1, lane: 3 as 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: -1 as 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0.5 as 0 }]), 8).length).toBe(1);
  });

  it("same lane needs at least half a beat between notes", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1.5, lane: 0 }]), 8)).toEqual([]);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1.25, lane: 0 }]), 8).length).toBe(1);
  });

  it("different lanes need a quarter beat, but may share a beat exactly (a two-lane moment)", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1.25, lane: 1 }]), 8)).toEqual([]);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1, lane: 2 }]), 8)).toEqual([]);
  });

  it("a duplicate note (same beat, same lane) is a problem", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1, lane: 0 }]), 8).length).toBe(1);
  });

  it("no more than two notes at once", () => {
    const c = chart([
      { beat: 1, lane: 0 },
      { beat: 1, lane: 1 },
      { beat: 1, lane: 2 },
    ]);
    expect(validateChart(c, 8).length).toBeGreaterThan(0);
  });

  it("rejects a non-positive bpm", () => {
    expect(validateChart(chart([], 0), 8).length).toBe(1);
  });
});

describe("judge", () => {
  it("perfect within 70 ms, good within 140 ms, otherwise miss (boundaries inclusive)", () => {
    expect(PERFECT_S).toBe(0.07);
    expect(GOOD_S).toBe(0.14);
    expect(judge(10, 10)).toBe("perfect");
    expect(judge(10, 10.07)).toBe("perfect");
    expect(judge(10, 9.93)).toBe("perfect");
    expect(judge(10, 10.071)).toBe("good");
    expect(judge(10, 10.14)).toBe("good");
    expect(judge(10, 9.86)).toBe("good");
    expect(judge(10, 10.141)).toBe("miss");
    expect(judge(10, 9.8)).toBe("miss");
  });
});

describe("matchPress", () => {
  const c = chart([
    { beat: 0, lane: 0 }, // 0 s
    { beat: 0.5, lane: 0 }, // 0.25 s
    { beat: 1, lane: 1 }, // 0.5 s
    { beat: 2, lane: 0 }, // 1 s
  ]);

  it("hits the nearest unhit note in that lane within the good window", () => {
    expect(matchPress(c, new Set(), 0, 0.2)).toEqual({ index: 1, judgement: "perfect" });
  });

  it("returns judgement from the time difference", () => {
    expect(matchPress(c, new Set(), 0, 0.25)).toEqual({ index: 1, judgement: "perfect" });
    expect(matchPress(c, new Set(), 0, 0.37)).toEqual({ index: 1, judgement: "good" });
  });

  it("picks the nearest of two candidates", () => {
    expect(matchPress(c, new Set(), 0, 0.13)?.index).toBe(1); // 0.13 from #0, 0.12 from #1
    expect(matchPress(c, new Set(), 0, 0.12)?.index).toBe(0);
  });

  it("ignores other lanes", () => {
    expect(matchPress(c, new Set(), 2, 0.5)).toBeNull();
    expect(matchPress(c, new Set(), 1, 0.5)?.index).toBe(2);
  });

  it("never hits a note twice", () => {
    expect(matchPress(c, new Set([2]), 1, 0.5)).toBeNull();
    expect(matchPress(c, new Set([1]), 0, 0.12)?.index).toBe(0);
  });

  it("returns null when nothing is in the window", () => {
    expect(matchPress(c, new Set(), 0, 0.7)).toBeNull();
    expect(matchPress(c, new Set(), 1, 0.7)).toBeNull();
  });
});

describe("expireMisses", () => {
  const c = chart([
    { beat: 0, lane: 0 }, // 0 s
    { beat: 1, lane: 1 }, // 0.5 s
    { beat: 2, lane: 2 }, // 1 s
  ]);

  it("reports unhit notes whose good window has passed", () => {
    expect(expireMisses(c, new Set(), 0.14)).toEqual([]);
    expect(expireMisses(c, new Set(), 0.15)).toEqual([0]);
    expect(expireMisses(c, new Set(), 0.7)).toEqual([0, 1]);
  });

  it("skips notes already resolved (hit or already missed), so each miss is reported once", () => {
    const resolved = new Set<number>();
    const first = expireMisses(c, resolved, 0.7);
    first.forEach((i) => resolved.add(i));
    expect(expireMisses(c, resolved, 0.8)).toEqual([]);
    expect(expireMisses(c, new Set([0]), 0.7)).toEqual([1]);
  });
});

describe("scoring", () => {
  it("starts empty", () => {
    expect(newScore()).toEqual({ combo: 0, bestCombo: 0, score: 0, perfect: 0, good: 0, miss: 0 });
  });

  it("perfect scores more than good, and combo builds then resets on a miss", () => {
    let s = newScore();
    s = applyJudgement(s, "perfect");
    const afterPerfect = s.score;
    let g = applyJudgement(newScore(), "good");
    expect(afterPerfect).toBeGreaterThan(g.score);
    s = applyJudgement(s, "good");
    s = applyJudgement(s, "perfect");
    expect(s.combo).toBe(3);
    expect(s.bestCombo).toBe(3);
    s = applyJudgement(s, "miss");
    expect(s.combo).toBe(0);
    expect(s.bestCombo).toBe(3);
    expect(s.miss).toBe(1);
    s = applyJudgement(s, "good");
    expect(s.combo).toBe(1);
    expect(s.bestCombo).toBe(3);
    expect([s.perfect, s.good, s.miss]).toEqual([2, 2, 1]);
    g = applyJudgement(g, "miss");
    expect(g.score).toBeGreaterThan(0); // a miss never takes points away
  });

  it("a longer combo is worth more per note, up to a cap", () => {
    let s = newScore();
    const gains: number[] = [];
    for (let i = 0; i < 40; i++) {
      const before = s.score;
      s = applyJudgement(s, "perfect");
      gains.push(s.score - before);
    }
    expect(gains[5]).toBeGreaterThan(gains[0]);
    expect(gains[39]).toBe(gains[30]);
  });

  it("stars: you can't fail (min 1); 60% hits is 2; 85% is 3", () => {
    const mk = (hit: number, miss: number) => ({ ...newScore(), perfect: hit, miss });
    expect(stars(mk(0, 100))).toBe(1);
    expect(stars(mk(59, 41))).toBe(1);
    expect(stars(mk(60, 40))).toBe(2);
    expect(stars(mk(84, 16))).toBe(2);
    expect(stars(mk(85, 15))).toBe(3);
    expect(stars(mk(100, 0))).toBe(3);
    expect(stars(newScore())).toBe(1);
  });

  it("good hits count as hits for stars", () => {
    expect(stars({ ...newScore(), good: 90, miss: 10 })).toBe(3);
  });
});
