import { describe, it, expect } from "vitest";
import {
  CONCERT_BPM,
  COUNT_IN_BEATS,
  HIT_Y,
  LANE_X,
  LEAD_S,
  SONG_LENGTH_S,
  STOP_MUSIC_S,
  TOP_Y,
  beatLength,
  brentFrame,
  concertResults,
  countInLabel,
  crowdFrame,
  finishConcert,
  hitLineFlash,
  isSongOver,
  laneForKeyCode,
  laneForTapX,
  noteY,
  shouldStopMusic,
  visibleNotes,
} from "../../lib/arni/concert.js";
import { ENCORE_BEATS, ENCORE_CHART } from "../../lib/arni/encoreChart.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { applyDevAction } from "../../lib/arni/hub.js";
import { emptySave, loadSave } from "../../lib/arni/save.js";
import { noteTime } from "../../lib/arni/rhythm.js";

describe("concert timing", () => {
  it("takes its tempo and length from the chart: 140 bpm, 176 beats", () => {
    expect(CONCERT_BPM).toBe(140);
    expect(beatLength()).toBeCloseTo(60 / 140, 9);
    expect(SONG_LENGTH_S).toBeCloseTo((ENCORE_BEATS * 60) / 140, 9);
  });

  it("stops the music before the loop's first notes are scheduled, but only after the last note", () => {
    expect(STOP_MUSIC_S).toBeLessThan(SONG_LENGTH_S);
    expect(STOP_MUSIC_S).toBeGreaterThan(SONG_LENGTH_S - 0.5);
    const last = noteTime(ENCORE_CHART, ENCORE_CHART.notes[ENCORE_CHART.notes.length - 1]);
    expect(STOP_MUSIC_S).toBeGreaterThan(last + 1);
    expect(shouldStopMusic(STOP_MUSIC_S - 0.01)).toBe(false);
    expect(shouldStopMusic(STOP_MUSIC_S)).toBe(true);
    expect(isSongOver(SONG_LENGTH_S - 0.01)).toBe(false);
    expect(isSongOver(SONG_LENGTH_S)).toBe(true);
  });
});

describe("falling notes", () => {
  it("a note is on the hit line at its time, and at the top LEAD_S earlier", () => {
    expect(noteY(10, 10)).toBeCloseTo(HIT_Y, 6);
    expect(noteY(10, 10 - LEAD_S)).toBeCloseTo(TOP_Y, 6);
    expect(noteY(10, 9.5)).toBeLessThan(noteY(10, 9.9));
    expect(noteY(10, 10.1)).toBeGreaterThan(HIT_Y);
  });

  it("shows only notes about to arrive or just passed, and never a resolved one", () => {
    const first = noteTime(ENCORE_CHART, ENCORE_CHART.notes[0]);
    expect(visibleNotes(ENCORE_CHART, new Set(), 0)).toEqual(first - 0 <= LEAD_S ? [0] : []);
    const at = first - LEAD_S + 0.01;
    expect(visibleNotes(ENCORE_CHART, new Set(), at)).toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set(), first - LEAD_S - 0.05)).not.toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set([0]), at)).not.toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set(), first + 5)).not.toContain(0);
  });

  it("has three lanes, left to right, inside the screen", () => {
    expect(LANE_X.length).toBe(3);
    expect(LANE_X[0]).toBeLessThan(LANE_X[1]);
    expect(LANE_X[1]).toBeLessThan(LANE_X[2]);
    expect(LANE_X[0]).toBeGreaterThan(0);
    expect(LANE_X[2]).toBeLessThan(1280);
  });
});

describe("inputs to lanes", () => {
  it("LEFT / UP or SPACE / RIGHT, and the other player-one keys", () => {
    expect(laneForKeyCode("ArrowLeft")).toBe(0);
    expect(laneForKeyCode("KeyA")).toBe(0);
    expect(laneForKeyCode("ArrowUp")).toBe(1);
    expect(laneForKeyCode("Space")).toBe(1);
    expect(laneForKeyCode("KeyZ")).toBe(1);
    expect(laneForKeyCode("ArrowRight")).toBe(2);
    expect(laneForKeyCode("KeyD")).toBe(2);
    expect(laneForKeyCode("Enter")).toBeNull();
    expect(laneForKeyCode("Escape")).toBeNull();
  });

  it("a tap goes to the nearest lane column", () => {
    expect(laneForTapX(0)).toBe(0);
    expect(laneForTapX(LANE_X[0])).toBe(0);
    expect(laneForTapX(LANE_X[1] - 5)).toBe(1);
    expect(laneForTapX(LANE_X[1] + 5)).toBe(1);
    expect(laneForTapX(LANE_X[2])).toBe(2);
    expect(laneForTapX(1280)).toBe(2);
  });
});

describe("the show", () => {
  it("counts in 3, 2, 1, GO on four beats", () => {
    expect(COUNT_IN_BEATS).toBe(4);
    expect([0, 1, 2, 3].map(countInLabel)).toEqual(["3", "2", "1", "GO!"]);
  });

  it("Brent bobs between perform 1 and 2 on the beat and knee-slides on the big moments", () => {
    const b = beatLength();
    expect(brentFrame(-1)).toBe("perform1");
    expect(brentFrame(0.1 * b)).toBe("perform1");
    expect(brentFrame(1.1 * b)).toBe("perform2");
    expect(brentFrame(2.1 * b)).toBe("perform1");
    // chorus starts at bars 16 and 32, and the last chord at bar 40
    for (const bar of [16, 32, 40]) {
      expect(brentFrame((bar * 4 + 0.1) * b)).toBe("perform3");
      expect(brentFrame((bar * 4 + 1.9) * b)).toBe("perform3");
      expect(brentFrame((bar * 4 + 2.5) * b)).not.toBe("perform3");
    }
    expect(brentFrame(30 * 4 * b)).not.toBe("perform3");
  });

  it("the crowd bobs on every beat", () => {
    const b = beatLength();
    expect(crowdFrame(0.1 * b)).not.toBe(crowdFrame(1.1 * b));
    expect(crowdFrame(0.1 * b)).toBe(crowdFrame(2.1 * b));
    expect(crowdFrame(-3)).toBe(1);
  });

  it("the hit line's glow fades after a hit", () => {
    expect(hitLineFlash(0)).toBe(1);
    expect(hitLineFlash(0.1)).toBeLessThan(1);
    expect(hitLineFlash(0.1)).toBeGreaterThan(0);
    expect(hitLineFlash(5)).toBe(0);
  });
});

describe("results", () => {
  it("each star count has its own kid-friendly line, and every one ends with the VIP pass", () => {
    const lines = ([1, 2, 3] as const).map((n) => concertResults(n));
    expect(new Set(lines.map((l) => l.line)).size).toBe(3);
    expect(lines[2].line).toBe("You rocked it, Shinedown Nation!");
    for (const l of lines) {
      expect(l.line.length).toBeGreaterThan(5);
      expect(l.pass.toLowerCase()).toContain("vip");
      expect(l.pass.toLowerCase()).toContain("backstage");
    }
  });

  it("never mentions failing", () => {
    for (const n of [1, 2, 3] as const) expect(JSON.stringify(concertResults(n)).toLowerCase()).not.toMatch(/fail|lose|lost|bad/);
  });
});

describe("finishConcert", () => {
  it("marks the concert done, and doing it again changes nothing", () => {
    const s = emptySave("x");
    expect(s.concertDone).toBe(false);
    const done = finishConcert(s);
    expect(done.concertDone).toBe(true);
    expect(finishConcert(done)).toBe(done);
  });
});

describe("saving the concert", () => {
  const load = (raw: string) => loadSave({ getItem: () => raw, setItem: () => undefined }, LEVEL_IDS);
  it("is remembered, and an old save hasn't done it", () => {
    const old: Record<string, unknown> = { ...emptySave("x") };
    delete old.concertDone;
    expect(load(JSON.stringify(old)).concertDone).toBe(false);
    expect(load(JSON.stringify(finishConcert(emptySave("x")))).concertDone).toBe(true);
  });
  it("has dev shortcuts to have done it or not", () => {
    expect(applyDevAction(emptySave("x"), "concert").concertDone).toBe(true);
    expect(applyDevAction(applyDevAction(emptySave("x"), "concert"), "noconcert").concertDone).toBe(false);
  });
});
