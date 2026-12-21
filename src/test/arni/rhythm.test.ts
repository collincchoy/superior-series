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
  applyHold,
  restBefore,
  MIN_GAP_BEATS,
  LANE_CHANGE_BEATS,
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
      { beat: 1, lane: 0 },
      { beat: 2.5, lane: 0 },
      { beat: 4.5, lane: 1 },
      { beat: 6, lane: "all" },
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
    expect(validateChart(chart([{ beat: 4, lane: 0 }, { beat: 1, lane: 0 }]), 8).some((p) => /order/.test(p))).toBe(true);
  });

  it("flags lanes that don't exist", () => {
    for (const lane of [3, -1, 0.5]) expect(validateChart(chart([{ beat: 1, lane: lane as 0 }]), 8).length).toBe(1);
  });

  it("needs a whole beat between strums", () => {
    expect(MIN_GAP_BEATS).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1.75, lane: 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 1, lane: 0 }]), 8).length).toBe(1);
  });

  it("needs two beats to get to another lane", () => {
    expect(LANE_CHANGE_BEATS).toBe(2);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 2, lane: 1 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 3, lane: 1 }]), 8)).toEqual([]);
  });

  it("an all-lanes line asks for no lane change, but doesn't hide one either", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 2, lane: "all" }, { beat: 3, lane: 1 }]), 8)).toEqual([]);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 2, lane: "all" }, { beat: 3, lane: 0 }]), 8)).toEqual([]);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 2, lane: "all" }, { beat: 3, lane: 2 }]), 8).length).toBe(1);
  });

  it("the top and bottom lanes are two hops apart, so they need three beats", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 3, lane: 2 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0 }, { beat: 4, lane: 2 }]), 8)).toEqual([]);
  });

  it("rejects a non-positive bpm", () => {
    expect(validateChart(chart([], 0), 8).length).toBe(1);
  });
});

describe("judge", () => {
  it("perfect within 80 ms", () => {
    expect(PERFECT_S).toBe(0.08);
    for (const t of [10, 10.08, 9.92]) expect(judge(10, t)).toBe("perfect");
  });
  it("good within 180 ms, early or late", () => {
    expect(GOOD_S).toBe(0.18);
    for (const t of [9.82, 10.18]) expect(judge(10, t)).toBe("good");
    for (const t of [9.81, 10.19]) expect(judge(10, t)).toBe("miss");
  });
});

describe("long notes", () => {
  it("the gaps count from where a long note ends", () => {
    expect(validateChart(chart([{ beat: 1, lane: 0, hold: 2 }, { beat: 4, lane: 0 }]), 8)).toEqual([]);
    expect(validateChart(chart([{ beat: 1, lane: 0, hold: 2 }, { beat: 3.5, lane: 0 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0, hold: 2 }, { beat: 4, lane: 1 }]), 8).length).toBe(1);
  });
  it("must end inside the song, on the grid, and last at least a beat", () => {
    expect(validateChart(chart([{ beat: 6, lane: 0, hold: 3 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0, hold: 1.1 }]), 8).length).toBe(1);
    expect(validateChart(chart([{ beat: 1, lane: 0, hold: 0.5 }]), 8).length).toBe(1);
  });
  it("holding adds points and nothing else; letting go early costs nothing", () => {
    const s = applyJudgement(newScore(), "perfect");
    const held = applyHold(s, 2);
    expect(held.score).toBeGreaterThan(s.score);
    expect({ ...held, score: 0 }).toEqual({ ...s, score: 0 });
    expect(applyHold(s, 0)).toEqual(s);
  });
  it("knows how long the player has rested before a note", () => {
    const c = chart([{ beat: 1, lane: 0, hold: 2 }, { beat: 5, lane: 0 }]);
    expect(restBefore(c, 1)).toBe(2);
    expect(restBefore(c, 0)).toBe(1);
  });
});

describe("matchPress", () => {
  const c = chart([
    { beat: 1, lane: 0 }, // 0.5 s
    { beat: 2, lane: 0 }, // 1 s
    { beat: 4, lane: 1 }, // 2 s
    { beat: 6, lane: "all" }, // 3 s
  ]);

  it("plays the nearest note on Arni's lane", () => {
    expect(matchPress(c, new Set(), 0, 0.52)).toEqual({ index: 0, judgement: "perfect" });
    expect(matchPress(c, new Set(), 0, 0.85)).toEqual({ index: 1, judgement: "good" });
  });
  it("ignores notes on other lanes", () => {
    expect(matchPress(c, new Set(), 1, 0.5)).toBeNull();
    expect(matchPress(c, new Set(), 0, 2)).toBeNull();
  });
  it("an all-lanes line can be played from anywhere", () => {
    for (const lane of [0, 1, 2] as const) expect(matchPress(c, new Set(), lane, 3)?.index).toBe(3);
  });
  it("never plays a note twice, and a strum at nothing is just a strum", () => {
    expect(matchPress(c, new Set([0]), 0, 0.5)).toBeNull();
    expect(matchPress(c, new Set(), 0, 0)).toBeNull();
  });
});

describe("expireMisses", () => {
  const c = chart([
    { beat: 0, lane: 0 }, // 0 s
    { beat: 1, lane: 1 }, // 0.5 s
    { beat: 2, lane: 2 }, // 1 s
  ]);

  it("reports unhit notes whose good window has passed", () => {
    expect(expireMisses(c, new Set(), 0.18)).toEqual([]);
    expect(expireMisses(c, new Set(), 0.19)).toEqual([0]);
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
