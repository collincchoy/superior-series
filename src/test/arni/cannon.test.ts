import { describe, it, expect } from "vitest";
import { CANNON, ballDangerous, ballExpired, ballRect, ballTrail, trailEveryMs, bombDue, bombWarning, burstBomb, canReflect, launchBall, lobBomb, reflectBall, stepBall, underwaterRange, type Ball } from "../../lib/arni/cannon.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

const DT = 16;
function fly(b: Ball, ms: number, wet: boolean): Ball {
  for (let t = 0; t < ms; t += DT) b = stepBall(b, DT, wet);
  return b;
}

describe("cannonballs: launch and flight", () => {
  it("launches at the given speed, toward the target", () => {
    const b = launchBall({ x: 0, y: 0 }, { x: 300, y: 400 }, 500);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(500, 3);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.reflected).toBe(false);
    expect(b.sunk).toBe(false);
  });

  it("arrives where it was aimed, arc and all", () => {
    let b = launchBall({ x: 0, y: 0 }, { x: 800, y: 40 }, 420);
    for (let i = 0; i < 600 && b.x < 800; i++) b = stepBall(b, DT, false);
    expect(Math.abs(b.y - 40)).toBeLessThan(20);
  });

  it("flies dry with a gentle arc and never slows sideways", () => {
    const b0 = launchBall({ x: 0, y: 0 }, { x: 600, y: 0 }, 400);
    const b = fly(b0, 500, false);
    expect(b.vx).toBeCloseTo(b0.vx, 3);
    expect(b.vy).toBeGreaterThan(b0.vy);
    expect(ballDangerous(b)).toBe(true);
  });

  it("is a ball that is out of time after maxAgeMs", () => {
    const b = fly(launchBall({ x: 0, y: 0 }, { x: 1, y: 0 }, 10), CANNON.maxAgeMs + 100, false);
    expect(ballExpired(b)).toBe(true);
  });
});

describe("cannonballs in water: they slow and sink", () => {
  it("slows right down in water, and ends up sunk (a harmless dud)", () => {
    let b = launchBall({ x: 0, y: 0 }, { x: 600, y: 0 }, 480);
    b = fly(b, 400, true);
    expect(Math.hypot(b.vx, b.vy)).toBeLessThan(480 / 2);
    b = fly(b, 4000, true);
    expect(b.sunk).toBe(true);
    expect(ballDangerous(b)).toBe(false);
    expect(canReflect(b)).toBe(false);
  });

  it("stops within about two and a half tiles of water at a typical speed", () => {
    const r = underwaterRange(480);
    expect(r).toBeGreaterThan(TILE_SIZE);
    expect(r).toBeLessThan(TILE_SIZE * 3);
    let b = launchBall({ x: 0, y: 0 }, { x: 1000, y: 0 }, 480);
    b = fly(b, 6000, true);
    expect(Math.abs(b.x)).toBeLessThan(r + 40);
  });

  it("can still be whipped back while it is slowing down underwater (it isn't sunk yet)", () => {
    const b = fly(launchBall({ x: 0, y: 0 }, { x: 600, y: 0 }, 480), 300, true);
    expect(b.sunk).toBe(false);
    expect(canReflect(b)).toBe(true);
  });
});

describe("whipping a cannonball back", () => {
  it("sends it at the target, fast, and it is no longer dangerous to Arni", () => {
    const b = reflectBall(launchBall({ x: 0, y: 0 }, { x: 600, y: 0 }, 400), { x: -300, y: -200 });
    expect(b.reflected).toBe(true);
    expect(Math.hypot(b.vx, b.vy)).toBeCloseTo(CANNON.reflectSpeed, 3);
    expect(b.vx).toBeLessThan(0);
    expect(b.vy).toBeLessThan(0);
    expect(ballDangerous(b)).toBe(false);
    expect(canReflect(b)).toBe(false);
  });

  it("is not slowed or sunk by water: a whipped ball underwater still gets there", () => {
    const b0 = reflectBall(fly(launchBall({ x: 0, y: 0 }, { x: 600, y: 0 }, 480), 300, true), { x: 0, y: -500 });
    const b = fly(b0, Math.ceil((500 / CANNON.reflectSpeed) * 1000), true);
    expect(Math.abs(b.y + 500)).toBeLessThan(60);
    expect(b.sunk).toBe(false);
  });
});

describe("Sky Rex's bombs", () => {
  it("a lobbed bomb is exactly where it was sent when its fuse runs out, arc and all", () => {
    let b = lobBomb({ x: 0, y: 0 }, { x: 240, y: 300 }, 1300);
    expect(b.fuseMs).toBe(1300);
    for (let t = 0; t < 1300; t += DT) {
      expect(bombDue(b)).toBe(false);
      b = stepBall(b, DT, false);
    }
    expect(bombDue(b)).toBe(true);
    expect(Math.abs(b.x - 240)).toBeLessThan(6);
    expect(Math.abs(b.y - 300)).toBeLessThan(10);
  });

  it("blinks only near the end of its fuse, faster as it runs down", () => {
    const b = lobBomb({ x: 0, y: 0 }, { x: 100, y: 100 }, 1300);
    expect(bombWarning({ ...b, ageMs: 200 })).toBe(false);
    const late = [900, 950, 1000, 1050, 1100, 1150, 1200, 1250].map((ageMs) => bombWarning({ ...b, ageMs }));
    expect(late).toContain(true);
    expect(late).toContain(false);
    // a plain ball never blinks or bursts
    const ball = launchBall({ x: 0, y: 0 }, { x: 100, y: 100 }, 300);
    expect(bombDue({ ...ball, ageMs: 99999 })).toBe(false);
    expect(bombWarning({ ...ball, ageMs: 1200 })).toBe(false);
  });

  it("bursts into evenly spread shards: small, quick to fade, and dangerous", () => {
    const b = { ...lobBomb({ x: 0, y: 0 }, { x: 100, y: 100 }, 1300), x: 50, y: 60 };
    const shards = burstBomb(b, 6, 240, 600);
    expect(shards).toHaveLength(6);
    for (const s of shards) {
      expect(s.x).toBe(50);
      expect(s.y).toBe(60);
      expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(240, 3);
      expect(s.size).toBeLessThan(CANNON.size);
      expect(ballDangerous(s)).toBe(true);
      expect(bombDue(s)).toBe(false);
      expect(ballExpired({ ...s, ageMs: 599 })).toBe(false);
      expect(ballExpired({ ...s, ageMs: 600 })).toBe(true);
      expect(ballRect(s).right - ballRect(s).left).toBe(s.size);
    }
    // they fly every way: some left, some right, some up
    expect(shards.some((s) => s.vx < -1)).toBe(true);
    expect(shards.some((s) => s.vx > 1)).toBe(true);
    expect(shards.some((s) => s.vy < -1)).toBe(true);
  });

  it("a bomb or a shard can't be whipped back (only the deck's plain balls can)", () => {
    const b = lobBomb({ x: 0, y: 0 }, { x: 100, y: 100 }, 1300);
    expect(canReflect(b)).toBe(false);
    expect(canReflect(burstBomb(b, 4, 200, 500)[0])).toBe(false);
  });
});

describe("cannonball trails", () => {
  const ball = launchBall({ x: 0, y: 0 }, { x: 400, y: 0 }, 420);

  it("smokes in the air, bubbles underwater, and leaves nothing once sunk", () => {
    expect(ballTrail(ball, false)).toBe("smoke");
    expect(ballTrail(ball, true)).toBe("bubbles");
    expect(ballTrail({ ...ball, sunk: true }, true)).toBe(null);
    expect(ballTrail({ ...ball, sunk: true }, false)).toBe(null);
  });

  it("a whipped ball bubbles underwater but leaves no smoke in the air (it is Arni's now)", () => {
    const back = reflectBall(ball, { x: -400, y: 0 });
    expect(ballTrail(back, true)).toBe("bubbles");
    expect(ballTrail(back, false)).toBe(null);
  });

  it("a bomb's shards leave no trail", () => {
    const shard = burstBomb(lobBomb({ x: 0, y: 0 }, { x: 100, y: 100 }, 1300), 4, 200, 500)[0];
    expect(ballTrail(shard, false)).toBe(null);
    expect(ballTrail(shard, true)).toBe(null);
  });

  it("bubbles thin out as a ball slows toward sinking, so a live one reads apart from a dying one", () => {
    const fast = trailEveryMs(ball, "bubbles");
    const slow = trailEveryMs({ ...ball, vx: CANNON.sinkBelowSpeed + 10, vy: 0 }, "bubbles");
    expect(slow).toBeGreaterThan(2 * fast);
    expect(slow).toBeLessThanOrEqual(400);
    expect(fast).toBeGreaterThanOrEqual(40);
    // smoke keeps a steady beat
    expect(trailEveryMs(ball, "smoke")).toBe(trailEveryMs({ ...ball, vx: 100, vy: 0 }, "smoke"));
  });
});
