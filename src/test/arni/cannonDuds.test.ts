import { describe, it, expect } from "vitest";
import { ballDangerous, ballExpired, ballTrail, canReflect, CANNON, dudBall, highLob, kickDud, launchBall, reflectBall, leavesDud, burstBomb, lobBomb, rollBall, skipBall, smashesCrates, stepBall, straightBall, type Ball } from "../../lib/arni/cannon.js";

/** Shots you can read (straight or a high lob), and missed balls that lie on the deck as ammo. */
const fly = (b: Ball, ms: number, dt = 16): Ball => {
  for (let t = 0; t < ms; t += dt) b = stepBall(b, Math.min(dt, ms - t), false);
  return b;
};

describe("a straight shot", () => {
  it("flies level when aimed level, with no arc", () => {
    const b = fly(straightBall({ x: 0, y: 100 }, { x: -600, y: 100 }, 420), 1000);
    expect(b.y).toBe(100);
    expect(b.x).toBeCloseTo(-420, 3);
  });
});

describe("a high lob", () => {
  it("lands on its mark at any frame rate, coming down from well above", () => {
    for (const dt of [8, 16, 33]) {
      const from = { x: 0, y: 300 };
      const b = highLob(from, { x: 500, y: 340 }, 1200);
      expect(fly(b, 600, dt).y).toBeLessThan(from.y - 150);
      const end = fly(b, 1200, dt);
      expect(end.x).toBeCloseTo(500, 3);
      expect(end.y).toBeCloseTo(340, 3);
      expect(end.vy).toBeGreaterThan(0);
    }
  });
});

describe("a skipper", () => {
  it("flies straight to the water it is aimed at, then hops", () => {
    let b = skipBall({ x: 0, y: 0 }, { x: -400, y: 80 }, 400, 3);
    b = fly(b, 500);
    expect(b.y / -b.x).toBeCloseTo(0.2, 6);
    const hop = stepBall(b, 16, true);
    expect(hop.vy).toBeLessThan(0);
    expect(stepBall(hop, 16, false).vy).toBeGreaterThan(hop.vy);
  });
});

describe("crates", () => {
  it("stop a cannonball; a roller, a skipper and Arni's own ball smash on through", () => {
    const at = { x: 0, y: 0 };
    const to = { x: 100, y: 0 };
    expect(smashesCrates(straightBall(at, to, 400))).toBe(false);
    expect(smashesCrates(highLob(at, to, 1000))).toBe(false);
    expect(smashesCrates(rollBall(at, 1, 200))).toBe(true);
    expect(smashesCrates(skipBall(at, to, 400, 3))).toBe(true);
    expect(smashesCrates(reflectBall(straightBall(at, to, 400), at))).toBe(true);
    expect(smashesCrates({ ...skipBall(at, to, 400, 3), sunk: true })).toBe(false);
  });
});

describe("which misses leave a dud", () => {
  it("cannonballs and skippers do; rollers, bombs, their shards and Arni's own don't", () => {
    const at = { x: 0, y: 0 };
    const to = { x: 100, y: 0 };
    expect(leavesDud(straightBall(at, to, 400))).toBe(true);
    expect(leavesDud(highLob(at, to, 1000))).toBe(true);
    expect(leavesDud(skipBall(at, to, 400, 3))).toBe(true);
    expect(leavesDud(rollBall(at, 1, 200))).toBe(false);
    expect(leavesDud(lobBomb(at, to, 900))).toBe(false);
    for (const s of burstBomb(lobBomb(at, to, 900), 6, 200, 400)) expect(leavesDud(s)).toBe(false);
    expect(leavesDud(reflectBall(straightBall(at, to, 400), at))).toBe(false);
  });
});

describe("a dud", () => {
  const dud = dudBall({ ...launchBall({ x: 200, y: 90 }, { x: 0, y: 90 }, 400), ageMs: 3000 }, 128);
  it("lies still on the deck, harmless, with no trail, until it fades", () => {
    expect(dud.y).toBe(128 - CANNON.size / 2);
    expect(ballDangerous(dud)).toBe(false);
    expect(ballTrail(dud, false)).toBeNull();
    const later = fly(dud, CANNON.dudMs - 50);
    expect([later.x, later.y]).toEqual([dud.x, dud.y]);
    expect(ballExpired(later)).toBe(false);
    expect(ballExpired(fly(dud, CANNON.dudMs))).toBe(true);
  });
  it("can be whipped back at him, however long it has lain there", () => {
    expect(canReflect(dud)).toBe(true);
    const back = reflectBall(fly(dud, CANNON.dudMs - 50), { x: 800, y: 0 });
    expect(back.reflected).toBe(true);
    expect(back.dud).toBeUndefined();
    expect(ballExpired(fly(back, 1000))).toBe(false);
    expect(fly(back, 500).x).toBeGreaterThan(dud.x);
  });
  it("or sent flat along the deck", () => {
    const k = fly(kickDud(dud, -1), 500);
    expect(k.y).toBe(dud.y);
    expect(k.x).toBeLessThan(dud.x);
    expect(ballDangerous(k)).toBe(false);
  });
});
