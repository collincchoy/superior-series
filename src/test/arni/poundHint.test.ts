import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { LEVEL_W5_3 } from "../../lib/arni/level/levels/w5-3.js";
import { poundHintNear, poundHintText, poundPlates } from "../../lib/arni/poundHint.js";

const plate = { tx: 23, ty: 16 };
/** Arni's box, centered on tile column `tx`, his feet on the top of row `ty`. */
const arni = (tx: number, ty: number) => {
  const x = (tx + 0.5) * TILE_SIZE;
  return { left: x - 20, right: x + 20, top: ty * TILE_SIZE - 80, bottom: ty * TILE_SIZE };
};

describe("the pound switch prompt", () => {
  it("says to jump first, with the controls the player has", () => {
    expect(poundHintText(false)).toBe("Jump, then press ↓!");
    expect(poundHintText(true)).toBe("Jump, then press ▼!");
  });

  it("finds Storm Tower's one plate", () => {
    expect(poundPlates(parseLevel(LEVEL_W5_3))).toEqual([plate]);
    expect(poundPlates(parseLevel(["P.N", "###"]))).toEqual([]);
  });

  it("shows while Arni is near, on the plate or jumping over it", () => {
    expect(poundHintNear(plate, arni(23, 16))).toBe(true);
    expect(poundHintNear(plate, arni(23, 13))).toBe(true);
    expect(poundHintNear(plate, arni(17, 16))).toBe(true);
    expect(poundHintNear(plate, arni(27, 16))).toBe(true);
  });

  it("shows as Arni comes off the updraft onto the plate's floor", () => {
    expect(poundHintNear(plate, arni(28, 16))).toBe(true);
  });

  it("stays hidden far away, and from the floor below", () => {
    expect(poundHintNear(plate, arni(13, 16))).toBe(false);
    expect(poundHintNear(plate, arni(23, 26))).toBe(false);
    expect(poundHintNear(plate, arni(23, 19))).toBe(false);
    expect(poundHintNear(plate, arni(23, 6))).toBe(false);
  });
});
