import { describe, it, expect } from "vitest";
import { CANNON, ballDangerous, ballExpired, canReflect, launchBall, reflectBall, stepBall, underwaterRange, type Ball } from "../../lib/arni/cannon.js";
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
