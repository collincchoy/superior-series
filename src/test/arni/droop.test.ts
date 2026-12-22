import { describe, expect, it } from "vitest";
import { DROOP, droopIsSolid, newDroop, stepDroop, type Droop } from "../../lib/arni/droop.js";

const run = (d: Droop, totalMs: number, standing: boolean, overlapping = standing, step = 50): Droop => {
  let cur = d;
  for (let t = 0; t < totalMs; t += step) cur = stepDroop(cur, step, standing, overlapping);
  return cur;
};

describe("drooping sunflower state machine", () => {
  it("starts upright and solid", () => {
    const d = newDroop();
    expect(d.state).toBe("upright");
    expect(droopIsSolid(d.state)).toBe(true);
  });

  it("stays upright with nobody on it", () => {
    expect(run(newDroop(), 10000, false).state).toBe("upright");
  });

  it("shakes after standing for the stand time, still solid", () => {
    expect(run(newDroop(), DROOP.standMs - 100, true).state).toBe("upright");
    const d = run(newDroop(), DROOP.standMs + 50, true);
    expect(d.state).toBe("shaking");
    expect(droopIsSolid(d.state)).toBe(true);
  });

  it("forgets a short visit: stepping off resets the stand timer", () => {
    let d = run(newDroop(), DROOP.standMs - 100, true);
    d = run(d, 100, false);
    d = run(d, DROOP.standMs - 100, true);
    expect(d.state).toBe("upright");
  });

  it("keeps shaking and then droops even if Arni jumps off", () => {
    let d = run(newDroop(), DROOP.standMs + 50, true);
    expect(d.state).toBe("shaking");
    d = run(d, DROOP.shakeMs + 50, false);
    expect(d.state).toBe("drooped");
    expect(droopIsSolid(d.state)).toBe(false);
  });

  it("stays drooped for the droop time, then recovers", () => {
    let d = run(newDroop(), DROOP.standMs + DROOP.shakeMs + 100, true);
    expect(d.state).toBe("drooped");
    d = run(d, DROOP.droopMs - 200, false);
    expect(d.state).toBe("drooped");
    d = run(d, 300, false);
    expect(d.state).toBe("recovering");
    expect(droopIsSolid(d.state)).toBe(false);
  });

  it("springs back upright after the recover time when nobody overlaps it", () => {
    let d = run(newDroop(), DROOP.standMs + DROOP.shakeMs + 100, true);
    d = run(d, DROOP.droopMs + DROOP.recoverMs + 200, false);
    expect(d.state).toBe("upright");
    expect(droopIsSolid(d.state)).toBe(true);
  });

  it("does not turn solid while Arni overlaps it", () => {
    let d = run(newDroop(), DROOP.standMs + DROOP.shakeMs + 100, true);
    d = run(d, DROOP.droopMs + DROOP.recoverMs + 500, false, true);
    expect(d.state).toBe("recovering");
    d = run(d, 100, false, false);
    expect(d.state).toBe("upright");
  });

  it("a flower that just sprang up does not shake instantly", () => {
    let d = run(newDroop(), DROOP.standMs + DROOP.shakeMs + 100, true);
    d = run(d, DROOP.droopMs + DROOP.recoverMs + 100, false);
    expect(d.state).toBe("upright");
    d = run(d, 100, true);
    expect(d.state).toBe("upright");
  });

  it("has sensible documented timings", () => {
    // long enough to land, look and jump (playtest 2026-12-21: half a second was not)
    expect(DROOP.standMs).toBe(700);
    expect(DROOP.shakeMs).toBeGreaterThanOrEqual(200);
    expect(DROOP.droopMs).toBeGreaterThanOrEqual(1500);
  });

  it("does not mutate its input", () => {
    const d = newDroop();
    stepDroop(d, 1000, true, true);
    expect(d).toEqual(newDroop());
  });
});
