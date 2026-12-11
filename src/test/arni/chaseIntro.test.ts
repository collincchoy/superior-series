import { describe, it, expect } from "vitest";
import { CHASE_INTRO, chaseAmbience, chaseIntroFrame, chaseIntroLines, chaseIntroPeek, chaseIntroStep, newChaseIntro } from "../../lib/arni/chase.js";

describe("the chase intro", () => {
  it("starts with the wall off the left edge of the view", () => {
    expect(chaseIntroPeek(0)).toBeLessThan(0);
    expect(chaseIntroPeek(CHASE_INTRO.surgeAtMs)).toBeLessThan(0);
  });

  it("surges well into view, holds, then slides back off before it ends", () => {
    const mid = (CHASE_INTRO.surgeAtMs + CHASE_INTRO.inMs + CHASE_INTRO.outAtMs) / 2;
    expect(chaseIntroPeek(mid)).toBeGreaterThan(200);
    expect(chaseIntroPeek(CHASE_INTRO.doneMs)).toBeLessThan(0);
  });

  it("is done after its run time, or when skipped once the skip delay has passed", () => {
    let s = newChaseIntro();
    s = chaseIntroStep(s, 100, true);
    expect(s.done).toBe(false); // too soon to skip: a held key from the menu doesn't eat it
    s = chaseIntroStep(s, CHASE_INTRO.skipAfterMs, false);
    expect(s.done).toBe(false);
    s = chaseIntroStep(s, 16, true);
    expect(s.done).toBe(true);
    let t = newChaseIntro();
    for (let ms = 0; ms < CHASE_INTRO.doneMs + 32; ms += 16) t = chaseIntroStep(t, 16, false);
    expect(t.done).toBe(true);
  });

  it("a key held down from before the intro only skips once it's let go and pressed again", () => {
    let s = newChaseIntro();
    s = chaseIntroStep(s, CHASE_INTRO.skipAfterMs + 50, true);
    expect(s.done).toBe(false);
    s = chaseIntroStep(s, 16, false);
    s = chaseIntroStep(s, 16, true);
    expect(s.done).toBe(true);
  });

  it("pans the camera back so the wall shows behind Arni, never on top of him", () => {
    const peak = (CHASE_INTRO.surgeAtMs + CHASE_INTRO.inMs + CHASE_INTRO.outAtMs) / 2;
    // Arni near the left edge of the map: the camera has to look past it.
    const f = chaseIntroFrame(peak, 140, 0);
    expect(f.front).toBeLessThanOrEqual(140 - CHASE_INTRO.gapPx + 20);
    expect(f.front - f.scrollX).toBeGreaterThan(250); // well into view
    expect(140 - f.scrollX).toBeLessThan(1280 - 100); // Arni still on screen
    // Before and after, the camera is where it was.
    expect(chaseIntroFrame(0, 140, 0).scrollX).toBe(0);
    expect(chaseIntroFrame(CHASE_INTRO.doneMs, 140, 0).scrollX).toBe(0);
    // Far into a level there's room: no pan needed.
    expect(chaseIntroFrame(peak, 3000, 3000 - 640).scrollX).toBe(2360);
  });

  it("says what's coming: snow in the peaks, a storm in the sky", () => {
    expect(chaseIntroLines(false).title).toMatch(/avalanche/i);
    expect(chaseIntroLines(true).title).toMatch(/storm/i);
  });
});

describe("the chase's background rumble", () => {
  it("is silent while the chase waits, and after it stops", () => {
    expect(chaseAmbience({ moving: false, warn: 0, onScreen: false, stopped: false })).toBe(0);
    expect(chaseAmbience({ moving: true, warn: 0, onScreen: true, stopped: true })).toBe(0);
  });

  it("is loudest with the wall on screen and fades as it falls behind", () => {
    const near = chaseAmbience({ moving: true, warn: 0, onScreen: true, stopped: false });
    const mid = chaseAmbience({ moving: true, warn: 0.5, onScreen: false, stopped: false });
    const far = chaseAmbience({ moving: true, warn: 0, onScreen: false, stopped: false });
    expect(near).toBe(1);
    expect(mid).toBeGreaterThan(far);
    expect(mid).toBeLessThan(near);
    expect(far).toBeGreaterThan(0); // still faintly there: it's always coming
  });
});
