import { describe, it, expect } from "vitest";
import { SWIRL, swirlPush, swirlPushAt, swirlLiftColumn, type SwirlDef } from "../../lib/arni/swirl.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { stepPlayer, initialPlayer, type PlayerEnv } from "../../lib/arni/player.js";
import { emptyInput } from "../../lib/arni/input.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { SWIRL_CHARS } from "../../lib/arni/level/legend.js";

const cw: SwirlDef = { tx: 10, ty: 10, r: 4, spin: "cw" };
const ccw: SwirlDef = { ...cw, spin: "ccw" };
const cx = (10 + 0.5) * TILE_SIZE;
const cy = (10 + 0.5) * TILE_SIZE;
const R = 4 * TILE_SIZE;
const mid = R * 0.6;

describe("swirlPush", () => {
  it("clockwise: right along the top, down on the right, left along the bottom, up on the left", () => {
    const top = swirlPush(cw, cx, cy - mid);
    const right = swirlPush(cw, cx + mid, cy);
    const bottom = swirlPush(cw, cx, cy + mid);
    const left = swirlPush(cw, cx - mid, cy);
    expect(top.x).toBeGreaterThan(0.5);
    expect(right.y).toBeGreaterThan(0.5);
    expect(bottom.x).toBeLessThan(-0.5);
    expect(left.y).toBeLessThan(-0.5);
  });

  it("anticlockwise is the mirror image", () => {
    const top = swirlPush(ccw, cx, cy - mid);
    const right = swirlPush(ccw, cx + mid, cy);
    const bottom = swirlPush(ccw, cx, cy + mid);
    const left = swirlPush(ccw, cx - mid, cy);
    expect(top.x).toBeLessThan(-0.5);
    expect(right.y).toBeLessThan(-0.5);
    expect(bottom.x).toBeGreaterThan(0.5);
    expect(left.y).toBeGreaterThan(0.5);
  });

  it("is zero at and outside the radius", () => {
    expect(swirlPush(cw, cx + R, cy)).toEqual({ x: 0, y: 0 });
    expect(swirlPush(cw, cx, cy - R - 10)).toEqual({ x: 0, y: 0 });
    expect(swirlPush(cw, cx + R * 3, cy + R * 3)).toEqual({ x: 0, y: 0 });
  });

  it("is soft at the very centre and strongest in the middle band", () => {
    const len = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);
    const centre = len(swirlPush(cw, cx + 1, cy));
    const band = len(swirlPush(cw, cx + mid, cy));
    const nearRim = len(swirlPush(cw, cx + R * 0.97, cy));
    expect(centre).toBeLessThan(0.1);
    expect(band).toBeGreaterThan(0.9);
    expect(nearRim).toBeLessThan(band * 0.4);
    expect(len(swirlPush(cw, cx, cy))).toBe(0);
  });

  it("falls off smoothly toward the rim", () => {
    let last = Infinity;
    for (let f = 0.8; f < 1; f += 0.04) {
      const m = Math.hypot(swirlPush(cw, cx + R * f, cy).x, swirlPush(cw, cx + R * f, cy).y);
      expect(m).toBeLessThanOrEqual(last + 1e-9);
      last = m;
    }
  });

  it("pulls a little inward so Arni rides round rather than flying off, never more than the ride itself", () => {
    const right = swirlPush(cw, cx + mid, cy);
    expect(right.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(-SWIRL.inward - 1e-9);
    expect(Math.abs(right.x)).toBeLessThan(Math.abs(right.y));
  });

  it("keeps its magnitude bounded at every point", () => {
    for (let x = cx - R - 20; x <= cx + R + 20; x += 9)
      for (let y = cy - R - 20; y <= cy + R + 20; y += 9) {
        const p = swirlPush(cw, x, y);
        expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(1.05);
      }
  });
});

describe("swirlPushAt (several swirls)", () => {
  it("is null outside every swirl, the push inside one, and clamped where two overlap", () => {
    expect(swirlPushAt([cw], 0, 0)).toBeNull();
    expect(swirlPushAt([cw], cx, cy - mid)!.x).toBeGreaterThan(0.5);
    const both = swirlPushAt([cw, { ...cw, tx: 11 }], cx + 20, cy - mid)!;
    expect(Math.hypot(both.x, both.y)).toBeLessThanOrEqual(1.05);
  });
});

describe("swirlLiftColumn (what the reachability model credits)", () => {
  it("is on the rising side: the left for clockwise, the right for anticlockwise", () => {
    expect(swirlLiftColumn(cw).tx).toBeLessThan(cw.tx);
    expect(swirlLiftColumn(ccw).tx).toBeGreaterThan(ccw.tx);
  });
  it("stays inside the disc", () => {
    for (const s of [cw, ccw, { ...cw, r: 3 }]) {
      const c = swirlLiftColumn(s);
      expect(Math.hypot(c.tx - s.tx, c.top - s.ty)).toBeLessThanOrEqual(s.r);
      expect(Math.hypot(c.tx - s.tx, c.bottom - s.ty)).toBeLessThanOrEqual(s.r);
      expect(c.bottom).toBeGreaterThan(c.top);
      // only a little above the centre: a ride at a run (below) peaks about this high
      expect(s.ty - c.top).toBeLessThanOrEqual(Math.ceil(s.r * 0.4));
    }
  });
});

describe("swirls in a level", () => {
  it("parses the legend chars into swirls (small and large, each spin) and leaves the cell empty", () => {
    const [cwSmall, ccwSmall] = ["(", ")"].map((c) => SWIRL_CHARS[c]);
    expect(cwSmall).toMatchObject({ spin: "cw" });
    expect(ccwSmall).toMatchObject({ spin: "ccw" });
    expect(Object.values(SWIRL_CHARS).some((s) => s.r > cwSmall.r)).toBe(true);
    const level = parseLevel(["P.(..", "#####"]);
    expect(level.swirls).toEqual([{ tx: 2, ty: 0, r: cwSmall.r, spin: "cw" }]);
    expect(level.tiles[0][2]).toBeNull();
  });
});

describe("Arni in a swirl", () => {
  const run = (swirl: { x: number; y: number }, grounded: boolean, ms: number, right = false) => {
    let s = initialPlayer();
    for (let t = 0; t < ms; t += 16) {
      const env: PlayerEnv = { grounded: grounded && s.vy >= 0, canStand: true, vx: s.vx, vy: s.vy, swirl };
      s = stepPlayer(s, { ...emptyInput(), right }, env, 16).state;
    }
    return s;
  };

  it("the top of the ring carries him along, steering still counts", () => {
    expect(run({ x: 1, y: 0 }, true, 600).vx).toBeGreaterThan(100);
    expect(run({ x: 1, y: 0 }, true, 600, true).vx).toBeGreaterThan(run({ x: 0, y: 0 }, true, 600, true).vx);
  });

  it("the rising side lifts him off the ground up to a top speed", () => {
    const s = run({ x: 0, y: -1 }, true, 1000);
    expect(s.vy).toBeLessThan(0);
    expect(s.vy).toBeGreaterThanOrEqual(-SWIRL.maxRise);
    expect(s.grounded).toBe(false);
  });

  it("the falling side carries him down, never slams him: it starts the drop, then holds it to a steady sink", () => {
    const early = (swirl: { x: number; y: number }) => run(swirl, false, 64).vy;
    expect(early({ x: 0, y: 1 })).toBeGreaterThan(early({ x: 0, y: 0 }));
    expect(run({ x: 0, y: 1 }, false, 1000).vy).toBeCloseTo(SWIRL.maxSink, 0);
    expect(SWIRL.maxSink).toBeLessThan(TUNING.maxFallSpeed / 2);
  });

  it("falling into one catches him, wherever in it he lands", () => {
    let s = { ...initialPlayer(), grounded: false, vy: 1100 };
    for (let t = 0; t < 250; t += 16) s = stepPlayer(s, emptyInput(), { grounded: false, canStand: true, vx: 0, vy: s.vy, swirl: { x: 0.3, y: 0 } }, 16).state;
    expect(s.vy).toBeLessThanOrEqual(SWIRL.maxSink + 1);
  });

  it("he can still jump out of the lift: a jump faster than the lift is never slowed", () => {
    const jumped = stepPlayer(
      { ...initialPlayer(), grounded: true },
      { ...emptyInput(), jump: true },
      { grounded: true, canStand: true, vx: 0, vy: 0, swirl: { x: 0, y: -1 } },
      16,
    ).state;
    expect(jumped.vy).toBeLessThan(-SWIRL.maxRise);
  });
});

describe("riding a swirl (a flat-ground simulation of Arni's own step)", () => {
function rideHeight(r: number, spin: "cw"|"ccw", hold: "left"|"right"|"none", startDx?: number) {
    const T = 64;
    const sw = [{ tx: 20, ty: 10, r, spin }];
    const floorY = 12 * T; // feet
    let x = (20 + (startDx ?? (spin === "cw" ? -r - 1 : r + 1)) + 0.5) * T, y = floorY;
    let s = initialPlayer();
    let minY = y;
    for (let t = 0; t < 4000; t += 16) {
      const grounded = y >= floorY && s.vy >= 0;
      const mid = { x, y: y - 39 };
      const push = swirlPushAt(sw, mid.x, mid.y) ?? undefined;
      const inp = { ...emptyInput(), right: hold === "right", left: hold === "left" };
      s = stepPlayer(s, inp, { grounded, canStand: true, vx: s.vx, vy: s.vy, swirl: push }, 16).state;
      x += s.vx * 0.016; y += s.vy * 0.016;
      if (y > floorY) { y = floorY; }
      minY = Math.min(minY, y);
    }
    return (floorY - minY) / T;
  }
  
  it("a small swirl by the ground carries him 3 tiles up when he stands in its rising side, and 2 even at a run", () => {
    expect(rideHeight(3, "cw", "none", -2)).toBeGreaterThan(3);
    expect(rideHeight(3, "cw", "right")).toBeGreaterThan(2);
  });
  it("a large one lifts him higher, and the anticlockwise one is its mirror (rises on the right)", () => {
    expect(rideHeight(5, "cw", "none", -3)).toBeGreaterThan(rideHeight(3, "cw", "none", -2));
    expect(rideHeight(3, "ccw", "none", 2)).toBeCloseTo(rideHeight(3, "cw", "none", -2), 1);
  });
  it("stays well short of a lift that would fling him out of the level", () => {
    expect(rideHeight(5, "cw", "none", -3)).toBeLessThan(7);
  });
});
