import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { LEVEL_W4B_2 } from "../../lib/arni/level/levels/w4b-2.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { crossesGap, firstThornGap, gapSuccess, rideThrough, touches, type RideStep } from "./swirlRide.js";

/** Starry Night's thorn pit: the swirls must carry an ordinary player over, not only a perfect one (playtest 2026-12-20). */
describe("Starry Night: the swirls over the thorn pit", () => {
  const level = parseLevel(LEVEL_W4B_2);
  const gap = firstThornGap(level);

  it("holding right gets him across from any reasonable jump", () => {
    expect(gapSuccess(level, gap, "hold")).toBeGreaterThanOrEqual(0.95);
  });

  it("so does tapping right", () => {
    expect(gapSuccess(level, gap, "tap")).toBeGreaterThanOrEqual(0.95);
  });

  it("letting go in the air just rides round, clear of the thorns, until he goes on", () => {
    expect(gapSuccess(level, gap, "coast")).toBeGreaterThanOrEqual(0.9);
  });

  it("just walking into the first swirl works too", () => {
    expect(crossesGap(level, gap, null, 200, "hold")).toBe(true);
  });

  it("opens with a large swirl", () => {
    const over = level.swirls.filter((s) => s.tx >= gap.from && s.tx <= gap.to).sort((a, b) => a.tx - b.tx);
    expect(over[0].r).toBe(5);
  });

  it("no Spotter lobs peels at the ride: none within 10 tiles before the pit or 8 after it", () => {
    for (const s of level.spawns.filter((sp) => sp.kind === "spotter")) expect(s.tx < gap.from - 10 || s.tx > gap.to + 8, `spotter at ${s.tx}`).toBe(true);
  });
});

describe("Starry Night: what the swirls are for (playtest 2026-12-21)", () => {
  const level = parseLevel(LEVEL_W4B_2);
  /** Rows of sky above the village part, whose rows are written here as if there were none. */
  const TOP = level.height - 16;
  const eggs = level.spawns.filter((s) => s.kind === "egg").sort((a, b) => a.tx - b.tx);
  const got = (path: RideStep[], n: number) => touches(path, eggs[n].tx, eggs[n].ty);
  /** Hold `dir` all the way, and press JUMP once `when` is true. */
  const run = (from: number, ms: number, dir: (p: RideStep) => "left" | "right" | null, when: (p: RideStep) => boolean = () => false) => {
    let at = -1;
    return rideThrough(level, from, ms, (p) => {
      if (at < 0 && when(p)) at = p.t;
      const d = dir(p);
      return { left: d === "left", right: d === "right", jump: at >= 0 && p.t < at + 250 };
    });
  };

  it("the first swirl gives egg 1 for just riding it, whenever he jumps", () => {
    expect(got(run(19, 4000, () => "right"), 0)).toBe(true);
    for (let x = 19.5; x <= 24; x += 0.5) expect(got(run(18, 4000, () => "right", (p) => p.x > x), 0), `jump at ${x}`).toBe(true);
  });

  it("egg 2 needs a throw from the big swirl's rising side: just running across misses it", () => {
    expect(got(run(66, 5000, () => "right"), 1)).toBe(false);
    const rising = (y: number) => run(66, 5000, (p) => (p.y < TOP + y ? null : "right"), (p) => p.x > 71 && p.y < TOP + y);
    const hits = [12.5, 12, 11.5, 11, 10.5].filter((y) => got(rising(y), 1));
    expect(hits.length).toBeGreaterThanOrEqual(3);
  });

  it("egg 3's ledge and the cypress are out of a charged jump's reach: the swirls are the way up", () => {
    const street = level.height - 2;
    let ledge = eggs[2].ty;
    while (level.tiles[ledge][eggs[2].tx] !== "branch") ledge++;
    expect(street - ledge).toBeGreaterThanOrEqual(5);
    // …and the egg can't be snagged from under the ledge: his head at the top of a charged jump stays below it
    const head = street - (TUNING.chargedJumpVelocity ** 2 / (2 * TUNING.gravity) + 78) / 64;
    expect(head).toBeGreaterThan(eggs[2].ty + 1);
    const trunk = [...Array(40).keys()].map((i) => i + 95).find((x) => level.tiles[street - 1][x] === "ground")!;
    let top = street - 1;
    while (level.tiles[top - 1][trunk] === "ground") top--;
    expect(street - top).toBeGreaterThanOrEqual(5);
  });

  it("the anticlockwise swirl throws him onto egg 3's ledge, a hop below it", () => {
    const hits = [12.5, 12, 11.5, 11].filter((y) => {
      let turned = false;
      const path = run(88, 5000, (p) => { turned = turned || p.x > 94.8; return p.grounded && p.y < TOP + 10 ? null : turned ? "left" : "right"; }, (p) => p.x > 93.5 && p.y < TOP + y);
      return got(path, 2) || path.some((p) => p.grounded && p.y === TOP + 9);
    });
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });

  it("holding right rides the big swirl onto the cypress's first bough", () => {
    expect(run(97, 4000, (p) => (p.grounded && p.y < TOP + 13 ? null : "right")).some((p) => p.grounded && p.y < TOP + 10 && p.x > 103)).toBe(true);
  });

  it("no minion stands inside a swirl, where he'd be carried into it", () => {
    for (const s of level.spawns.filter((sp) => ["spotter", "bunchling", "peelback"].includes(sp.kind)))
      for (const w of level.swirls) expect(Math.hypot(s.tx - w.tx, s.ty - w.ty), `${s.kind} at ${s.tx}`).toBeGreaterThan(w.r);
  });
});
