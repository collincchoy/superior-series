import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { fitBodyX } from "../../lib/arni/level/bodyFit.js";
import { rectHitsSolid } from "../../lib/arni/level/collision.js";
import { bodyFor } from "../../lib/arni/player.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

// A 3-tile room on the floor of row 2, walls at cols 0 and 4.
const room = parseLevel([
  "#...#",
  "#P..#",
  "#####",
]);
const floor = 2 * T;
const crouch = bodyFor("crouch");
const stand = bodyFor("stand");

const hits = (cx: number, w: number, h: number) =>
  rectHitsSolid(room, cx - w / 2, floor - h, cx + w / 2, floor - 1);

describe("fitBodyX", () => {
  it("keeps the centre when the new box already fits", () => {
    expect(fitBodyX(room, 2.5 * T, floor, crouch.width, crouch.height)).toBe(2.5 * T);
  });

  it("slides away from a wall on the left so the wider crouch box doesn't sink into it", () => {
    const cx = T + stand.width / 2; // standing flush against the left wall
    expect(hits(cx, crouch.width, crouch.height)).toBe(true);
    const fitted = fitBodyX(room, cx, floor, crouch.width, crouch.height);
    expect(fitted).not.toBeNull();
    expect(hits(fitted as number, crouch.width, crouch.height)).toBe(false);
    expect(fitted).toBe(T + crouch.width / 2);
  });

  it("slides away from a wall on the right", () => {
    const cx = 4 * T - stand.width / 2;
    const fitted = fitBodyX(room, cx, floor, crouch.width, crouch.height);
    expect(fitted).toBe(4 * T - crouch.width / 2);
  });

  it("returns null when the gap is narrower than the box", () => {
    const shaft = parseLevel([
      "#.#",
      "#P#",
      "###",
    ]);
    // One tile (64px) wide: a 44px stand fits, a 70px box can't.
    expect(fitBodyX(shaft, 1.5 * T, floor, 70, crouch.height)).toBeNull();
    expect(fitBodyX(shaft, 1.5 * T, floor, crouch.width, crouch.height)).toBe(1.5 * T);
  });
});
