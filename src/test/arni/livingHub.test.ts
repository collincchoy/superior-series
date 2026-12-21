import { describe, expect, it } from "vitest";
import { DECORATIONS } from "../../lib/arni/decorations";
import { babyStartX, boardSpot, FURNITURE_SPOTS, TIME_BOARD, timeBoardSpot, PERCH_CHANCE, PET_COOLDOWN_MS, TROPHY_BOARD, WISH_STAND, perchSpots, roamBounds, roamStep, shouldPet, surfaceRow, unlockedIds } from "../../lib/arni/hubLayout";
import { LOWER_TY } from "../../lib/arni/hubFloors";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel";
import { parseLevel } from "../../lib/arni/level/parseLevel";
import { emptySave } from "../../lib/arni/save";

const T = 64;
const level = parseLevel(HUB_LEVEL);

describe("the hub's ground", () => {
  const ground = surfaceRow(level);
  it("is the lower floor, flat all the way along: babies don't wander about upstairs", () => {
    expect(ground).toEqual(Array.from({ length: level.width }, (_, tx) => (tx < 2 || tx >= level.width - 2 ? 0 : 12 * T)));
  });

  it("stays clear of the end walls", () => {
    const b = roamBounds(level);
    expect(b.left).toBeGreaterThanOrEqual(2 * T);
    expect(b.right).toBeLessThanOrEqual((level.width - 2) * T);
    expect(b.right - b.left).toBeGreaterThan(45 * T); // the whole floor
  });

  it("every fixed spot downstairs stands on it", () => {
    const spots = [TROPHY_BOARD, TIME_BOARD, WISH_STAND, ...FURNITURE_SPOTS, ...DECORATIONS.filter((d) => !d.hang && d.groundTy === LOWER_TY).map((d) => ({ id: d.id, x: d.x, groundTy: d.groundTy }))];
    for (const s of spots) {
      expect(ground[Math.floor(s.x / T)], s.id).toBe((s.groundTy + 1) * T);
    }
  });
});

describe("babies roam the whole valley and sit on what is unlocked", () => {
  const bounds = roamBounds(level);
  const seq = (...v: number[]) => {
    let i = 0;
    return () => v[i++ % v.length];
  };

  it("walks anywhere between the bounds, far beyond the nest", () => {
    const left = roamStep(seq(0.99, 0), bounds, []);
    const right = roamStep(seq(0.99), bounds, []);
    expect(left.perchY).toBeNull();
    expect(left.x).toBeGreaterThanOrEqual(bounds.left);
    expect(right.x).toBeLessThanOrEqual(bounds.right);
    expect(right.x).toBeGreaterThan(bounds.right - 2 * T);
  });

  it("sometimes picks a seat, and only among the perches it is given", () => {
    const perches = [
      { id: "a", x: 500, y: 300 },
      { id: "b", x: 900, y: 200 },
    ];
    const step = roamStep(seq(PERCH_CHANCE - 0.01, 0.9), bounds, perches);
    expect(step.perchY).toBe(200);
    expect(step.x).toBe(900);
    expect(step.waitMs).toBeGreaterThan(2000);
    const ground = roamStep(seq(PERCH_CHANCE + 0.01, 0.5), bounds, perches);
    expect(ground.perchY).toBeNull();
  });

  it("never sits with no perches", () => {
    for (let r = 0; r < 1; r += 0.1) expect(roamStep(() => r, bounds, []).perchY).toBeNull();
  });

  it("a fresh save has nowhere to sit; each unlocked decoration adds a seat on its top", () => {
    expect(perchSpots(unlockedIds(emptySave("w1-1")))).toEqual([]);
    const seats = perchSpots(["rexStatue", "jukebox", "fountain", "raptorSwing"]);
    expect(seats.map((p) => p.id)).toEqual(["fountain", "jukebox"]); // the swing hangs, and the statue is upstairs: no seat
    const first = DECORATIONS.filter((d) => d.id === "fountain")[0];
    expect(seats[0].x).toBe(first.x);
    expect(seats[0].y).toBeLessThan((first.groundTy + 1) * T - first.height + 20);
    expect(seats[0].y).toBeGreaterThan((first.groundTy + 1) * T - first.height - 20);
  });
});

describe("petting the buddy", () => {
  const near = { arni: { x: 1000, y: 700 }, buddy: { x: 900, y: 700 }, lastPetAt: -9999 };
  it("a fresh WHIP press with the buddy close pets it", () => {
    expect(shouldPet({ ...near, fresh: true, now: 0 })).toBe(true);
  });
  it("not when the press already used a door, the nest, the shop, the board or a decoration", () => {
    expect(shouldPet({ ...near, fresh: true, now: 0, usedElsewhere: true })).toBe(false);
    expect(shouldPet({ ...near, fresh: true, now: 0, usedElsewhere: false })).toBe(true);
  });
  it("not when the whip is held, the buddy is far, or it was just petted", () => {
    expect(shouldPet({ ...near, fresh: false, now: 0 })).toBe(false);
    expect(shouldPet({ ...near, fresh: true, now: 0, buddy: { x: 1400, y: 700 } })).toBe(false);
    expect(shouldPet({ ...near, fresh: true, now: 0, buddy: { x: 900, y: 300 } })).toBe(false);
    expect(shouldPet({ ...near, fresh: true, now: PET_COOLDOWN_MS - 1, lastPetAt: 0 })).toBe(false);
    expect(shouldPet({ ...near, fresh: true, now: PET_COOLDOWN_MS, lastPetAt: 0 })).toBe(true);
  });
});

describe("the board's spot", () => {
  it("is where the board stands, so Arni walks back to it after closing it", () => {
    expect(boardSpot()).toEqual({ tx: Math.floor(TROPHY_BOARD.x / T), ty: TROPHY_BOARD.groundTy });
    expect(timeBoardSpot()).toEqual({ tx: Math.floor(TIME_BOARD.x / T), ty: TIME_BOARD.groundTy });
  });
});

describe("where babies first appear", () => {
  it("never in a wall or off the ground, whatever the seed", () => {
    const ground = surfaceRow(level);
    const bounds = roamBounds(level);
    const nest = level.spawns.filter((s) => s.kind === "babyNest")[0];
    const nestX = (nest.tx + 0.5) * T;
    for (let i = 0; i <= 200; i++) {
      const x = babyStartX(() => i / 200, nestX, 4 * T, bounds);
      expect(x).toBeGreaterThanOrEqual(bounds.left);
      expect(x).toBeLessThanOrEqual(bounds.right);
      const y = ground[Math.floor(x / T)];
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(level.height * T);
      expect(level.tiles[Math.floor(y / T) - 1][Math.floor(x / T)]).toBeNull();
    }
  });
});
