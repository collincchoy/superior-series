import { describe, it, expect } from "vitest";
import { parseLevel, tileVariant } from "../../lib/arni/level/parseLevel.js";
import { TILE_CHARS, TILE_PROPS } from "../../lib/arni/level/legend.js";
import { exposedFaces } from "../../lib/arni/level/collision.js";
import { withTile } from "../../lib/arni/blocks.js";
import { isSafeGround } from "../../lib/arni/buddy.js";
import { onSlipperyGround, THIN_ICE, thinIceRegrowMs, thinIceStage } from "../../lib/arni/ice.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { ICE_TEST_LEVEL } from "../../lib/arni/level/levels/iceTestLevel.js";

// Ice at columns 0–2, ground at 3–4, thin ice at 5–6.
const level = parseLevel([
  "P......",
  "III##--",
]);
/** Arni's body standing on row 0 with his middle over column `col`. */
const standingAt = (col: number) => ({ left: col * T + 10, right: col * T + 54, top: T - 78, bottom: T });

describe("ice and thin ice tiles", () => {
  it("I is ice and - is thin ice", () => {
    expect(TILE_CHARS.I).toBe("ice");
    expect(TILE_CHARS["-"]).toBe("thinIce");
    expect(level.tiles[1][0]).toBe("ice");
    expect(level.tiles[1][5]).toBe("thinIce");
  });

  it("both are solid ground to stand on; neither hurts, smashes or digs", () => {
    for (const k of ["ice", "thinIce"] as const) {
      const p = TILE_PROPS[k];
      expect(p).toMatchObject({ solid: true, standable: true, hazard: false, breakable: false, diggable: false });
    }
  });

  it("only ice is slippery (thin ice is scary enough already)", () => {
    expect(TILE_PROPS.ice.slippery).toBe(true);
    expect(TILE_PROPS.thinIce.slippery).toBe(false);
    expect(TILE_PROPS.ground.slippery).toBe(false);
    expect(TILE_PROPS.snow.slippery).toBe(false);
  });

  it("a run of ice shows a top edge, and the ice under it shows its inside", () => {
    const slab = parseLevel(["P....", ".III.", ".III.", "#####"]);
    expect(tileVariant(slab, 1, 1)).toBe("topLeft");
    expect(tileVariant(slab, 2, 1)).toBe("top");
    expect(tileVariant(slab, 3, 1)).toBe("topRight");
    expect(tileVariant(slab, 2, 2)).toBe("fill");
    expect(tileVariant(parseLevel(["P..", ".I.", "###"]), 1, 1)).toBe("topSolo");
  });
});

describe("onSlipperyGround", () => {
  it("is true standing on ice and false on ground or thin ice", () => {
    expect(onSlipperyGround(level, standingAt(1))).toBe(true);
    expect(onSlipperyGround(level, standingAt(3))).toBe(false);
    expect(onSlipperyGround(level, standingAt(5))).toBe(false);
  });

  it("goes by the tile under the middle of his feet at the edge of the ice", () => {
    const mostlyOnIce = { left: 2 * T + 4, right: 2 * T + 48, top: T - 78, bottom: T }; // middle in column 2
    const mostlyOnRock = { left: 3 * T - 10, right: 3 * T + 34, top: T - 78, bottom: T }; // middle in column 3
    expect(onSlipperyGround(level, mostlyOnIce)).toBe(true);
    expect(onSlipperyGround(level, mostlyOnRock)).toBe(false);
  });

  it("is false in the air or off the bottom of the level", () => {
    expect(onSlipperyGround(level, { left: 10, right: 54, top: -100, bottom: -30 })).toBe(false);
    expect(onSlipperyGround(level, { left: 10, right: 54, top: 5 * T, bottom: 6 * T })).toBe(false);
  });
});

describe("thin ice cracking", () => {
  it("cracks when stepped on, then breaks, then is gone", () => {
    expect(thinIceStage(0)).toBe("cracked");
    expect(thinIceStage(THIN_ICE.breakingAtMs - 1)).toBe("cracked");
    expect(thinIceStage(THIN_ICE.breakingAtMs)).toBe("breaking");
    expect(thinIceStage(THIN_ICE.goneAtMs - 1)).toBe("breaking");
    expect(thinIceStage(THIN_ICE.goneAtMs)).toBe("gone");
  });

  it("gives Arni a bit longer than crumbly rock to get off, and comes back slower", () => {
    expect(THIN_ICE.goneAtMs).toBeGreaterThan(450);
    expect(THIN_ICE.goneAtMs).toBeLessThan(1500);
    expect(THIN_ICE.regrowMs).toBeGreaterThan(3000);
  });

  it("always grows back; a boss's frozen lake a little sooner, so the fight keeps its floor", () => {
    expect(thinIceRegrowMs("nest")).toBe(THIN_ICE.regrowMs);
    expect(thinIceRegrowMs("boss")).toBe(THIN_ICE.bossRegrowMs);
    expect(THIN_ICE.bossRegrowMs).toBeLessThan(THIN_ICE.regrowMs);
  });

  it("a broken patch opens the faces of the blocks beside and under it", () => {
    const lake = parseLevel(["P....", "#---#", "#####"]);
    expect(exposedFaces(lake, 2, 2).up).toBe(false);
    expect(exposedFaces(lake, 1, 1).right).toBe(false);
    const broken = withTile(lake, 2, 1, null);
    expect(exposedFaces(broken, 2, 2).up).toBe(true);
    expect(exposedFaces(broken, 1, 1).right).toBe(true);
    expect(exposedFaces(broken, 3, 1).left).toBe(true);
  });

  it("a caught fall never puts Arni back on thin ice", () => {
    expect(isSafeGround(level, 5, 0)).toBe(false);
    expect(isSafeGround(level, 3, 0)).toBe(true);
    expect(isSafeGround(level, 1, 0)).toBe(true); // plain ice is fine
  });
});

describe("the ice sandbox", () => {
  it("has ice, a thin ice bridge and a goal nest, all within reach", () => {
    const l = parseLevel(ICE_TEST_LEVEL);
    expect(l.tiles.some((r) => r.indexOf("ice") >= 0)).toBe(true);
    expect(l.tiles.some((r) => r.indexOf("thinIce") >= 0)).toBe(true);
    expect(l.spawns.some((s) => s.kind === "nest")).toBe(true);
    expect(unreachableThings(l, jumpReach())).toEqual([]);
  });
});
