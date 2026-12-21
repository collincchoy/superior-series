import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { LEVEL_W4B_2 } from "../../lib/arni/level/levels/w4b-2.js";
import { crossesGap, firstThornGap, gapSuccess } from "./swirlRide.js";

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

  it("letting go in the air still sets him down somewhere safe to go on from", () => {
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
