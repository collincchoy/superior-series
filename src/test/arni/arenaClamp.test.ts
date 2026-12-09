import { describe, it, expect } from "vitest";
import { keepInArena } from "../../lib/arni/arena.js";

const L = 2624;
const R = 4096;
const W = 108;

describe("keepInArena (a boss never leaves the arena, whatever the frame step)", () => {
  it("leaves a boss that stays well inside untouched", () => {
    expect(keepInArena(3000, W, 300, 16, L, R)).toEqual({ left: 3000, vx: 300 });
    expect(keepInArena(3000, W, -300, 16, L, R)).toEqual({ left: 3000, vx: -300 });
  });

  it("limits a fast dash so one long frame can't carry it past the wall", () => {
    // 900 px/s for 250 ms would be 225 px, but only 20 px are left.
    const out = keepInArena(L + 20, W, -900, 250, L, R);
    expect(out.left).toBe(L + 20);
    expect(out.vx).toBeCloseTo((-20 / 250) * 1000, 5);
    const right = keepInArena(R - W - 20, W, 900, 250, L, R);
    expect(right.vx).toBeCloseTo((20 / 250) * 1000, 5);
  });

  it("whatever the step, the next position is inside", () => {
    for (const dt of [1, 16, 50, 250, 1000, 5000]) {
      for (const vx of [-1200, -900, -300, 0, 300, 900, 1200]) {
        for (const left of [L, L + 5, 3000, R - W - 5, R - W]) {
          const out = keepInArena(left, W, vx, dt, L, R);
          const next = out.left + (out.vx * dt) / 1000;
          expect(next, `${left} ${vx} ${dt}`).toBeGreaterThanOrEqual(L - 1e-6);
          expect(next + W, `${left} ${vx} ${dt}`).toBeLessThanOrEqual(R + 1e-6);
        }
      }
    }
  });

  it("puts a boss that is already outside back on the nearest edge and stops it going further out", () => {
    expect(keepInArena(L - 300, W, -500, 16, L, R)).toEqual({ left: L, vx: 0 });
    expect(keepInArena(R, W, 500, 16, L, R)).toEqual({ left: R - W, vx: 0 });
    // but it may move back in
    expect(keepInArena(L - 300, W, 500, 16, L, R).vx).toBe(500);
  });
});
