import { describe, it, expect } from "vitest";
import { TARGET_CONCERT_SCORE } from "../../lib/arni/targetTimes.js";
import {
  AMP_X,
  ARNI_X,
  CONCERT_BPM,
  COUNT_IN_BEATS,
  HIT_X,
  LANE_PAD_Y,
  LESSON,
  LANE_Y,
  LEAD_S,
  SONG_LENGTH_S,
  STOP_MUSIC_S,
  beatLength,
  bigMoment,
  brentFrame,
  concertResults,
  concertScoreCard,
  countInLabel,
  crowdFrame,
  finishConcert,
  formatScore,
  hopLane,
  isStrumSide,
  isSongOver,
  keyAction,
  laneForThumb,
  lessonStrum,
  lighting,
  noteX,
  nextLane,
  shouldStopMusic,
  tailLength,
  visibleNotes,
} from "../../lib/arni/concert.js";
import { ENCORE_BEATS, ENCORE_CHART } from "../../lib/arni/encoreChart.js";
import { LEVEL_IDS } from "../../lib/arni/level/levels/index.js";
import { applyDevAction } from "../../lib/arni/hub.js";
import { emptySave, loadSave } from "../../lib/arni/save.js";
import { noteTime } from "../../lib/arni/rhythm.js";

describe("concert timing", () => {
  it("takes its tempo and length from the chart: 104 bpm, 152 beats", () => {
    expect(CONCERT_BPM).toBe(104);
    expect(beatLength()).toBeCloseTo(60 / 104, 9);
    expect(SONG_LENGTH_S).toBeCloseTo((ENCORE_BEATS * 60) / 104, 9);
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

describe("the notes", () => {
  it("a note leaves the amps LEAD_S early and is in the ring on its beat", () => {
    expect(noteX(10, 10)).toBeCloseTo(HIT_X, 6);
    expect(noteX(10, 10 - LEAD_S)).toBeCloseTo(AMP_X, 6);
    expect(noteX(10, 10.1)).toBeLessThan(HIT_X);
  });

  it("the ring is clear of Arni, just past the end of his guitar", () => {
    expect(HIT_X - ARNI_X).toBeGreaterThanOrEqual(70);
    expect(HIT_X - ARNI_X).toBeLessThanOrEqual(110);
  });

  it("there is time to read it: two seconds or more on screen", () => {
    expect(LEAD_S).toBeGreaterThanOrEqual(2);
  });

  it("shows notes from the amps until they roll off the left edge, and never a finished one", () => {
    const first = noteTime(ENCORE_CHART, ENCORE_CHART.notes[0]);
    expect(visibleNotes(ENCORE_CHART, new Set(), first - LEAD_S - 0.05)).not.toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set(), first - LEAD_S + 0.01)).toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set([0]), first)).not.toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set(), first + 0.5)).toContain(0);
    expect(visibleNotes(ENCORE_CHART, new Set(), first + 9)).not.toContain(0);
  });

  it("a long note's tail stays until its own end has gone by", () => {
    const c = { bpm: 60, offset: 0, notes: [{ beat: 1, lane: 0 as const, hold: 6 }] };
    expect(visibleNotes(c, new Set(), 6)).toEqual([0]);
    expect(tailLength(c.notes[0], c.bpm)).toBeCloseTo(6 * (AMP_X - HIT_X) / LEAD_S, 6);
  });
});

describe("the lesson before the song", () => {
  it("teaches strumming where Arni stands, then changing catwalk, then holding", () => {
    expect(LESSON.map((l) => l.lane)).toEqual([1, 0, 1]);
    expect(LESSON.map((l) => !!l.hold)).toEqual([false, false, true]);
  });
  it("says it in few words, for touch and for keys", () => {
    for (const l of LESSON) for (const touch of [true, false]) {
      expect(l.text(touch).length).toBeGreaterThan(4);
      expect(l.text(touch).length).toBeLessThanOrEqual(44);
    }
    expect(LESSON[0].text(false)).toContain("SPACE");
    expect(LESSON[0].text(true)).toContain("STRUM");
  });
  it("only a strum on the right catwalk, with the note in the ring, passes", () => {
    expect(lessonStrum(LESSON[1], 1, true)).toBe(false);
    expect(lessonStrum(LESSON[1], 0, false)).toBe(false);
    expect(lessonStrum(LESSON[1], 0, true)).toBe(true);
  });
});

describe("controls", () => {
  it("keys: the usual jump keys strum, UP and DOWN change lanes", () => {
    for (const k of ["Space", "KeyZ"]) expect(keyAction(k)).toBe("strum");
    for (const k of ["ArrowUp", "KeyW"]) expect(keyAction(k)).toBe("up");
    for (const k of ["ArrowDown", "KeyS"]) expect(keyAction(k)).toBe("down");
    for (const k of ["Enter", "Escape", "ArrowLeft"]) expect(keyAction(k)).toBeNull();
  });

  it("a lane change stops at the top and bottom", () => {
    expect(hopLane(1, "up")).toBe(0);
    expect(hopLane(0, "up")).toBe(0);
    expect(hopLane(1, "down")).toBe(2);
    expect(hopLane(2, "down")).toBe(2);
  });

  it("touch: the whole right half is STRUM, the whole left half picks lanes", () => {
    expect(isStrumSide(1165)).toBe(true);
    expect(isStrumSide(700)).toBe(true);
    expect(isStrumSide(100)).toBe(false);
    expect(isStrumSide(600)).toBe(false);
  });

  it("the left thumb goes straight to the lane beside it, however far that is", () => {
    for (const lane of [0, 1, 2] as const) for (const from of [0, 1, 2] as const) expect(laneForThumb(LANE_PAD_Y[lane], from)).toBe(lane);
    expect(laneForThumb(0, 1)).toBe(0);
    expect(laneForThumb(720, 1)).toBe(2);
  });

  it("a thumb resting on the border between two lanes doesn't flicker", () => {
    const border = (LANE_PAD_Y[0] + LANE_PAD_Y[1]) / 2;
    for (const wobble of [-8, 8]) {
      expect(laneForThumb(border + wobble, 0)).toBe(0);
      expect(laneForThumb(border + wobble, 1)).toBe(1);
    }
  });

  it("lane pads line up with their lanes and are thumb-sized", () => {
    expect(LANE_PAD_Y[1] - LANE_PAD_Y[0]).toBe(LANE_Y[1] - LANE_Y[0]);
    expect(LANE_Y[1] - LANE_Y[0]).toBeGreaterThanOrEqual(110);
  });

  it("points at the lane of the next note to play", () => {
    const c = { bpm: 60, offset: 0, notes: [{ beat: 1, lane: 0 }, { beat: 3, lane: "all" }, { beat: 5, lane: 2 }] } as const;
    const chart = { ...c, notes: c.notes.slice() };
    expect(nextLane(chart, new Set(), 0)).toBe(0);
    expect(nextLane(chart, new Set([0]), 3.4)).toBe(2);
    expect(nextLane(chart, new Set([0]), 1.2)).toBeNull(); // the all-lanes line needs no move, and the one after is still in the amps
    expect(nextLane(chart, new Set([0, 1, 2]), 5)).toBeNull();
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
    // the first chorus, the band crashing back in for the last one, and the final chord
    for (const bar of [16, 30, 37]) {
      expect(brentFrame((bar * 4 + 0.1) * b)).toBe("perform3");
      expect(brentFrame((bar * 4 + 1.9) * b)).toBe("perform3");
      expect(brentFrame((bar * 4 + 2.5) * b)).not.toBe("perform3");
    }
    expect(brentFrame(20 * 4 * b)).not.toBe("perform3");
  });

  it("the crowd bobs on every beat", () => {
    const b = beatLength();
    expect(crowdFrame(0.1 * b)).not.toBe(crowdFrame(1.1 * b));
    expect(crowdFrame(0.1 * b)).toBe(crowdFrame(2.1 * b));
    expect(crowdFrame(-3)).toBe(1);
  });

  it("the flames go up once on each big moment", () => {
    const b = beatLength();
    expect(bigMoment(16 * 4 * b - 0.01)).toBe(0);
    expect(bigMoment(16 * 4 * b + 0.01)).toBe(1);
    expect(bigMoment(30 * 4 * b + 0.01)).toBe(2);
    expect(bigMoment(37 * 4 * b + 0.01)).toBe(3);
  });
});

describe("the lights follow the song", () => {
  const at = (bar: number) => lighting((bar * 4 + 0.1) * beatLength());
  it("cool in the verse, gold in the chorus, red in the breakdown", () => {
    const blue = (c: number) => (c & 255) - (c >> 16);
    expect(blue(at(5).colour)).toBeGreaterThan(40);
    expect(blue(at(17).colour)).toBeLessThan(-40);
    expect(blue(at(25).colour)).toBeLessThan(-100);
    expect(at(17).colour).not.toBe(at(25).colour);
  });
  it("the choruses are the brightest part of the show, the quiet parts the darkest", () => {
    for (const bar of [1, 5, 13, 25, 28]) {
      expect(at(17).glow, `bar ${bar}`).toBeGreaterThan(at(bar).glow);
      expect(at(31).glow, `bar ${bar}`).toBeGreaterThan(at(bar).glow);
    }
    expect(at(5).glow).toBeLessThan(at(25).glow);
  });
  it("the crowd holds up its phones when the song goes quiet", () => {
    expect(at(5).phones).toBe(true);
    expect(at(28).phones).toBe(true);
    for (const bar of [17, 25, 31]) expect(at(bar).phones, `bar ${bar}`).toBe(false);
  });
  it("confetti falls once the last chorus is in full swing", () => {
    expect(at(17).confetti).toBe(false);
    expect(at(29).confetti).toBe(false);
    expect(at(30).confetti).toBe(true);
    expect(at(37).confetti).toBe(true);
  });
});

describe("results", () => {
  it("each star count has its own kid-friendly line, short enough for one row of the card", () => {
    const lines = ([1, 2, 3] as const).map((n) => concertResults(n));
    expect(new Set(lines).size).toBe(3);
    expect(lines[2]).toBe("You rocked it, Shinedown Nation!");
    for (const l of lines) {
      expect(l).toContain("Shinedown Nation");
      expect(l.length).toBeLessThanOrEqual(38);
    }
  });

  it("never mentions failing", () => {
    for (const n of [1, 2, 3] as const) expect(concertResults(n).toLowerCase()).not.toMatch(/fail|lose|lost|bad/);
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

describe("the concert's best score", () => {
  it("is kept, and only a higher one replaces it", () => {
    const first = finishConcert(emptySave("x"), 9_000);
    expect(first.concertBest).toBe(9_000);
    expect(finishConcert(first, 8_000)).toBe(first);
    expect(finishConcert(first, 9_500).concertBest).toBe(9_500);
  });

  it("the card shows the best score so far, and says when this show beat the old one", () => {
    expect(concertScoreCard(9_000, 0, null)).toEqual({ best: 9_000, newBest: false, target: null });
    expect(concertScoreCard(8_000, 9_000, null)).toEqual({ best: 9_000, newBest: false, target: null });
    expect(concertScoreCard(9_000, 9_000, null).newBest).toBe(false);
    expect(concertScoreCard(9_500, 9_000, null)).toEqual({ best: 9_500, newBest: true, target: null });
  });

  it("shows Collin's score once one is set, beaten when any show has reached it", () => {
    expect(concertScoreCard(9_000, 0, 10_000).target).toEqual({ score: 10_000, beaten: false });
    expect(concertScoreCard(10_000, 0, 10_000).target).toEqual({ score: 10_000, beaten: true });
    expect(concertScoreCard(9_000, 11_000, 10_000).target).toEqual({ score: 10_000, beaten: true });
  });

  it("scores are easy to read", () => {
    expect([0, 950, 9_000, 29_050, 1_234_567].map(formatScore)).toEqual(["0", "950", "9,000", "29,050", "1,234,567"]);
  });

  it("the baked score to beat is a real score, or none", () => {
    expect(TARGET_CONCERT_SCORE === null || (Number.isInteger(TARGET_CONCERT_SCORE) && TARGET_CONCERT_SCORE > 0)).toBe(true);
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
  it("remembers the best score, and an old save has none", () => {
    const old: Record<string, unknown> = { ...finishConcert(emptySave("x")) };
    delete old.concertBest;
    expect(load(JSON.stringify(old)).concertBest).toBe(0);
    expect(load(JSON.stringify(old)).concertDone).toBe(true);
    expect(load(JSON.stringify(finishConcert(emptySave("x"), 9_000))).concertBest).toBe(9_000);
  });
  it("has dev shortcuts to have done it or not", () => {
    expect(applyDevAction(emptySave("x"), "concert").concertDone).toBe(true);
    expect(applyDevAction(applyDevAction(emptySave("x"), "concert"), "noconcert").concertDone).toBe(false);
  });
});
