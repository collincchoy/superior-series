import { describe, it, expect } from "vitest";
import { followStep, followTarget, Trail } from "../../lib/arni/follow.js";

describe("Trail (the buddy's and Cutie's follow)", () => {
  it("gives where Arni was about `lag` ago", () => {
    const t = new Trail(200);
    for (let ms = 0; ms <= 1000; ms += 50) t.push({ t: ms, x: ms, y: 500, facing: 1 });
    const h = t.head()!;
    expect(h.t).toBeGreaterThanOrEqual(750);
    expect(h.t).toBeLessThanOrEqual(800);
  });

  it("with one sample it's that sample, and empty after a reset", () => {
    const t = new Trail(200);
    expect(t.head()).toBeNull();
    t.push({ t: 0, x: 10, y: 20, facing: -1 });
    expect(t.head()).toEqual({ t: 0, x: 10, y: 20, facing: -1 });
    t.reset();
    expect(t.head()).toBeNull();
  });

  it("the target sits behind Arni's facing", () => {
    expect(followTarget({ t: 0, x: 500, y: 300, facing: 1 }, 80)).toEqual({ x: 420, y: 300 });
    expect(followTarget({ t: 0, x: 500, y: 300, facing: -1 }, 80)).toEqual({ x: 580, y: 300 });
  });

  it("eases toward the target, and gets there on a long frame", () => {
    const half = followStep({ x: 0, y: 0 }, { x: 90, y: 90 }, 45);
    expect(half).toEqual({ x: 45, y: 45 });
    expect(followStep({ x: 0, y: 0 }, { x: 90, y: -30 }, 200)).toEqual({ x: 90, y: -30 });
  });
});
