import { describe, expect, it } from "vitest";
import { VIEW_HEIGHT } from "../../lib/arni/constants.js";
import { FAST_FORWARD, tapeCounter, tapeSpeed, vcrBands, vcrJitter } from "../../lib/arni/vcr.js";

describe("fast-forwarding the credits like an old video tape", () => {
  it("plays normally until a press is really a hold, then runs fast for as long as it's held", () => {
    expect(tapeSpeed(null)).toBe(1);
    expect(tapeSpeed(0)).toBe(1);
    expect(tapeSpeed(FAST_FORWARD.afterMs - 1)).toBe(1);
    expect(tapeSpeed(FAST_FORWARD.afterMs)).toBe(FAST_FORWARD.speed);
    expect(tapeSpeed(60000)).toBe(FAST_FORWARD.speed);
    expect(FAST_FORWARD.speed).toBeGreaterThanOrEqual(6);
  });

  it("counts the tape in hours, minutes and seconds", () => {
    expect(tapeCounter(0)).toBe("0:00:00");
    expect(tapeCounter(9999)).toBe("0:00:09");
    expect(tapeCounter(75000)).toBe("0:01:15");
    expect(tapeCounter(3661000)).toBe("1:01:01");
  });

  it("rolls bands of static up the screen, wrapping round, with no jump from frame to frame", () => {
    for (let t = 0; t < 5000; t += 16) {
      const now = vcrBands(t);
      const next = vcrBands(t + 16);
      expect(now.length).toBeGreaterThanOrEqual(2);
      now.forEach((b, i) => {
        expect(b.y).toBeGreaterThanOrEqual(-b.h);
        expect(b.y).toBeLessThanOrEqual(VIEW_HEIGHT);
        const moved = b.y - next[i].y;
        if (moved >= 0) expect(moved).toBeLessThan(30);
        else expect(next[i].y).toBeGreaterThan(VIEW_HEIGHT - 60);
      });
    }
  });

  it("shakes the picture only slightly, and the static is see-through (nothing flashes)", () => {
    for (let t = 0; t < 5000; t += 16) expect(Math.abs(vcrJitter(t))).toBeLessThanOrEqual(6);
    for (const b of vcrBands(0)) expect(b.alpha).toBeLessThanOrEqual(0.3);
  });
});
