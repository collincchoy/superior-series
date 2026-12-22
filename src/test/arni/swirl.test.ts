import { describe, it, expect } from "vitest";
import { SWIRL, swirlPush, swirlPushAt, swirlRideAt, swirlLiftColumn, type SwirlDef } from "../../lib/arni/swirl.js";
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
      // no higher than the ring he rides
      expect(s.ty - c.top).toBeLessThanOrEqual(Math.ceil(s.r * 0.6));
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
  interface Sample { t: number; x: number; y: number; vx: number; vy: number; d: number; turns: number }
  /** Arni's own step through one swirl in open air, from an offset in tiles from its centre; `keys` sees each sample. */
  const ride = (def: SwirlDef, dx: number, dy: number, ms: number, keys: (s: Sample) => { left?: boolean; right?: boolean; jump?: boolean } = () => ({})): Sample[] => {
    const ox = (def.tx + 0.5) * TILE_SIZE;
    const oy = (def.ty + 0.5) * TILE_SIZE;
    let x = ox + dx * TILE_SIZE;
    let y = oy + dy * TILE_SIZE;
    let s = { ...initialPlayer(), grounded: false, coyoteMs: 0 };
    let angle = Math.atan2(y - oy, x - ox);
    let turned = 0;
    const out: Sample[] = [];
    let last: Sample = { t: 0, x: dx, y: dy, vx: 0, vy: 0, d: Math.hypot(dx, dy), turns: 0 };
    for (let t = 0; t < ms; t += 16) {
      const env: PlayerEnv = { grounded: false, canStand: true, vx: s.vx, vy: s.vy, swirl: swirlRideAt([def], x, y) ?? undefined };
      s = stepPlayer(s, { ...emptyInput(), ...keys(last) }, env, 16).state;
      x += s.vx * 0.016;
      y += s.vy * 0.016;
      const a = Math.atan2(y - oy, x - ox);
      let da = a - angle;
      if (da > Math.PI) da -= 2 * Math.PI;
      if (da < -Math.PI) da += 2 * Math.PI;
      turned += da;
      angle = a;
      last = { t: t + 16, x: (x - ox) / TILE_SIZE, y: (y - oy) / TILE_SIZE, vx: s.vx, vy: s.vy, d: Math.hypot(x - ox, y - oy) / TILE_SIZE, turns: turned / (2 * Math.PI) };
      out.push(last);
    }
    return out;
  };
  const end = (r: Sample[]) => r[r.length - 1];

  for (const r of [3, 5]) {
    it(`letting go carries him round and round (radius ${r})`, () => {
      const path = ride({ ...cw, r }, -r * 0.6, 0, 9000);
      expect(end(path).turns).toBeGreaterThan(2);
      for (const p of path.slice(60)) {
        expect(p.d).toBeGreaterThan(r * 0.35);
        expect(p.d).toBeLessThan(r * 0.8);
      }
      expect(end(ride({ ...ccw, r }, r * 0.6, 0, 9000)).turns).toBeCloseTo(-end(path).turns, 1);
    });

    it(`wherever he drops in, it picks him up (radius ${r})`, () => {
      for (const [dx, dy] of [[0.1, 0], [0, -0.5], [0.5, 0], [-0.5, -0.3], [0.4, -0.4]]) expect(end(ride({ ...cw, r }, dx * r, dy * r, 6000)).turns, `${dx},${dy}`).toBeGreaterThan(1);
    });
  }

  it("holding a direction breaks out on that side: he is never stuck in one", () => {
    for (const r of [3, 5])
      for (const spin of [cw, ccw]) {
        const right = ride({ ...spin, r }, -r * 0.6, 0, 3500, () => ({ right: true }));
        expect(right.some((p) => p.x > 0 && p.d > r), `right ${spin.spin} ${r}`).toBe(true);
        const left = ride({ ...spin, r }, r * 0.6, 0, 3500, () => ({ left: true }));
        expect(left.some((p) => p.x < 0 && p.d > r), `left ${spin.spin} ${r}`).toBe(true);
      }
  });

  it("JUMP throws him out the way he is going: up from the rising side, along from the top", () => {
    const launch = (when: (p: Sample) => boolean) => {
      let at = -1;
      const path = ride({ ...cw, r: 5 }, -3, 0, 6000, (p) => {
        if (at < 0 && p.t > 1000 && when(p)) at = p.t;
        return { jump: at >= 0 && p.t < at + 60 };
      });
      expect(at).toBeGreaterThan(0);
      return path.filter((p) => p.t > at && p.t < at + 700);
    };
    const up = launch((p) => p.x < -2.5 && Math.abs(p.y) < 0.6);
    const along = launch((p) => p.y < -2.5 && Math.abs(p.x) < 0.6);
    expect(Math.min(...up.map((p) => p.y))).toBeLessThan(-4);
    expect(Math.max(...along.map((p) => p.x))).toBeGreaterThan(5);
    // it leaves the swirl's hold, rather than being caught again at once
    expect(along.some((p) => p.d > 5)).toBe(true);
  });

  it("a launch never throws him at the ground, even from the falling side", () => {
    let pressed = false;
    const path = ride({ ...cw, r: 5 }, -3, 0, 6000, (p) => {
      if (!pressed && p.t > 800 && p.x > 2.5 && Math.abs(p.y) < 0.6) pressed = true;
      return { jump: pressed };
    });
    const i = path.findIndex((p) => p.t > 800 && p.x > 2.5 && Math.abs(p.y) < 0.6);
    expect(path[i + 1].vy).toBeLessThanOrEqual(0);
  });

  it("standing on its rising side lifts him off the ground", () => {
    const pull = swirlRideAt([cw], cx - mid, cy)!;
    let s = initialPlayer();
    for (let t = 0; t < 200; t += 16) s = stepPlayer(s, emptyInput(), { grounded: s.vy >= 0, canStand: true, vx: s.vx, vy: s.vy, swirl: pull }, 16).state;
    expect(s.vy).toBeLessThan(-100);
    expect(s.grounded).toBe(false);
  });

  it("falling into one fast catches him", () => {
    const pull = swirlRideAt([cw], cx, cy - mid)!;
    let s = { ...initialPlayer(), grounded: false, coyoteMs: 0, vy: 1100 };
    for (let t = 0; t < 400; t += 16) s = stepPlayer(s, emptyInput(), { grounded: false, canStand: true, vx: s.vx, vy: s.vy, swirl: pull }, 16).state;
    expect(s.vy).toBeLessThan(TUNING.maxFallSpeed / 3);
  });

  it("he can still jump into it at full height: a rising jump is never slowed", () => {
    const pull = swirlRideAt([cw], cx - mid, cy)!;
    const jumped = stepPlayer({ ...initialPlayer(), grounded: true }, { ...emptyInput(), jump: true }, { grounded: true, canStand: true, vx: 0, vy: 0, swirl: pull }, 16).state;
    expect(jumped.vy).toBeLessThan(-SWIRL.rideSpeed);
  });
});

describe("from one swirl to the next (part 3: the chain up to the moon)", () => {
  it("the swirl that threw him lets him go, but another one catches him straight away", () => {
    const low: SwirlDef = { tx: 10, ty: 20, r: 5, spin: "cw" };
    const high: SwirlDef = { tx: 13, ty: 12, r: 5, spin: "cw" };
    const lowX = (low.tx + 0.5) * TILE_SIZE - low.r * SWIRL.ring * TILE_SIZE;
    const lowY = (low.ty + 0.5) * TILE_SIZE;
    const step = (s: ReturnType<typeof initialPlayer>, x: number, y: number, jump: boolean) =>
      stepPlayer(s, { ...emptyInput(), jump }, { grounded: false, canStand: true, vx: s.vx, vy: s.vy, swirl: swirlRideAt([low, high], x, y) ?? undefined }, 16).state;
    let s = { ...initialPlayer(), grounded: false };
    for (let t = 0; t < 200; t += 16) s = step(s, lowX, lowY, false);
    s = step(s, lowX, lowY, true);
    expect(s.swirlRideMs).toBe(0);
    expect(step(s, lowX, lowY - 20, true).swirlRideMs).toBe(0);
    expect(step(s, (high.tx + 0.5) * TILE_SIZE - 150, (high.ty + 0.5) * TILE_SIZE, true).swirlRideMs).toBeGreaterThan(0);
  });
});
