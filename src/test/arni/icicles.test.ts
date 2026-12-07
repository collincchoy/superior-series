import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import {
  ICICLE,
  icicleFloorY,
  icicleHangs,
  icicleRect,
  icicleTriggered,
  newIcicle,
  shatterIcicle,
  stepIcicle,
  type Icicle,
} from "../../lib/arni/icicles.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { ICE_TEST_LEVEL } from "../../lib/arni/level/levels/iceTestLevel.js";

// An icicle hangs from the roof at column 3; the floor is 4 rows below it.
const cave = parseLevel([
  "#######",
  "...!...",
  ".......",
  ".......",
  "P......",
  "#######",
]);
/** Arni standing on the floor with his middle at pixel x. */
const arniAt = (x: number) => ({ left: x - 22, right: x + 22, top: 5 * T - 78, bottom: 5 * T });
const under = 3 * T + T / 2;

/** Run an icicle for `ms` in 16 ms steps with Arni at `arni` (or away). */
function run(ic: Icicle, ms: number, triggered: boolean, floorY: number): Icicle {
  let s = ic;
  for (let t = 0; t < ms; t += 16) s = stepIcicle(s, 16, triggered, floorY);
  return s;
}

describe("the icicle spawn", () => {
  it("! is an icicle", () => {
    expect(SPAWN_CHARS["!"]).toBe("icicle");
    expect(cave.spawns.some((s) => s.kind === "icicle" && s.tx === 3 && s.ty === 1)).toBe(true);
  });

  it("hangs from the solid tile above it", () => {
    expect(icicleHangs(cave, 3, 1)).toBe(true);
    expect(icicleHangs(parseLevel(["P..!", "....", "####"]), 3, 0)).toBe(false);
  });

  it("is a hazard, not a goal: reachability doesn't need Arni to get to it", () => {
    const high = parseLevel(["#########", "........!", ".........", ".........", ".........", "P........", "#########"]);
    expect(unreachableThings(high, jumpReach())).toEqual([]);
  });
});

describe("icicleTriggered", () => {
  it("falls when Arni walks right under it", () => {
    expect(icicleTriggered(cave, 3, 1, arniAt(under))).toBe(true);
    expect(icicleTriggered(cave, 3, 1, arniAt(under + ICICLE.triggerHalfWidth - 1))).toBe(true);
  });

  it("not when he's off to the side", () => {
    expect(icicleTriggered(cave, 3, 1, arniAt(under + ICICLE.triggerHalfWidth + 23))).toBe(false);
    expect(icicleTriggered(cave, 3, 1, arniAt(T / 2))).toBe(false);
  });

  it("not when something solid is between them, or he's above it", () => {
    const shelf = parseLevel(["#######", "...!...", "..###..", ".......", "P......", "#######"]);
    expect(icicleTriggered(shelf, 3, 1, arniAt(under))).toBe(false);
    expect(icicleTriggered(cave, 3, 1, { left: under - 22, right: under + 22, top: -100, bottom: -20 })).toBe(false);
  });

  it("not when he's too far below", () => {
    const deep = parseLevel(["#.", "!P", ...Array(ICICLE.rangeTiles + 2).fill(".."), "##"]);
    const x = T / 2;
    const bottom = (ICICLE.rangeTiles + 3) * T;
    expect(icicleTriggered(deep, 0, 1, { left: x - 22, right: x + 22, top: bottom - 78, bottom })).toBe(false);
  });
});

describe("stepIcicle", () => {
  const floorY = icicleFloorY(cave, 3, 1);

  it("finds the floor it will shatter on", () => {
    expect(floorY).toBe(5 * T);
    // No floor: it drops out of the bottom of the level.
    expect(icicleFloorY(parseLevel(["#.", "!P", "..", ".."]), 0, 1)).toBe(5 * T);
  });

  it("hangs still until triggered, then shakes for a moment before dropping", () => {
    const ic = newIcicle(3, 1);
    expect(run(ic, 1000, false, floorY).phase).toBe("hanging");
    const shaking = run(ic, 32, true, floorY);
    expect(shaking.phase).toBe("shaking");
    expect(shaking.y).toBe(ic.y);
    // Once shaking it falls even if Arni steps away.
    expect(run(shaking, ICICLE.shakeMs, false, floorY).phase).toBe("falling");
  });

  it("falls faster and faster, then shatters on the floor", () => {
    const falling = run(newIcicle(3, 1), ICICLE.shakeMs + 32, true, floorY);
    const later = run(falling, 100, false, floorY);
    expect(later.y).toBeGreaterThan(falling.y);
    expect(later.vy).toBeGreaterThan(falling.vy);
    const done = run(later, 2000, false, floorY);
    expect(done.phase).toBe("gone");
  });

  it("reports the frame it shatters, once", () => {
    let s = run(newIcicle(3, 1), ICICLE.shakeMs + 32, true, floorY);
    let shatters = 0;
    for (let t = 0; t < 2000; t += 16) {
      s = stepIcicle(s, 16, false, floorY);
      if (s.justShattered) shatters++;
    }
    expect(shatters).toBe(1);
  });

  it("grows back after a few seconds", () => {
    const gone = run(newIcicle(3, 1), ICICLE.shakeMs + 2000, true, floorY);
    expect(gone.phase).toBe("gone");
    const back = run(gone, ICICLE.regrowMs + 32, false, floorY);
    expect(back.phase).toBe("hanging");
    expect(back.y).toBe(newIcicle(3, 1).y);
    expect(ICICLE.regrowMs).toBeGreaterThanOrEqual(2500);
  });

});

describe("icicleRect (what hurts Arni)", () => {
  it("only a shaking or falling icicle hurts; a hanging or gone one doesn't", () => {
    const ic = newIcicle(3, 1);
    expect(icicleRect(ic)).toBeNull();
    const falling = run(ic, ICICLE.shakeMs + 100, true, icicleFloorY(cave, 3, 1));
    const r = icicleRect(falling);
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.right - r.left).toBeLessThan(T / 2); // a narrow spike, not the whole tile
    expect(r.left).toBeGreaterThan(3 * T);
    expect(r.right).toBeLessThan(4 * T);
  });
});

describe("shatterIcicle", () => {
  it("an icicle that hits Arni breaks on him and grows back like any other", () => {
    const floorY = icicleFloorY(cave, 3, 1);
    const falling = run(newIcicle(3, 1), ICICLE.shakeMs + 100, true, floorY);
    const hit = shatterIcicle(falling);
    expect(hit.phase).toBe("gone");
    expect(hit.justShattered).toBe(true);
    expect(icicleRect(hit)).toBeNull();
    expect(run(hit, ICICLE.regrowMs + 32, false, floorY).phase).toBe("hanging");
  });
});

describe("the ice sandbox's icicles", () => {
  it("all hang from the roof", () => {
    const l = parseLevel(ICE_TEST_LEVEL);
    const icicles = l.spawns.filter((s) => s.kind === "icicle");
    expect(icicles.length).toBeGreaterThan(0);
    for (const s of icicles) expect(icicleHangs(l, s.tx, s.ty), `${s.tx},${s.ty}`).toBe(true);
  });
});
