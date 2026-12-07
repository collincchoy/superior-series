import { describe, it, expect } from "vitest";
import { farLayer, followOffsetY, isTallLevel, CAMERA } from "../../lib/arni/camera.js";
import { LEVELS as ALL_LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";

/** v1's ten levels (Arni 2's worlds come after them). */
const LEVELS = ALL_LEVELS.slice(0, LIVE_LEVEL_COUNT);
import { TILE_SIZE, VIEW_HEIGHT } from "../../lib/arni/constants.js";
import { TALL_TEST_LEVEL } from "../../lib/arni/level/levels/tallTestLevel.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

describe("tall levels", () => {
  it("v1's levels aren't tall, so their camera and backdrop stay exactly as they were", () => {
    for (const l of LEVELS) expect(isTallLevel(l.rows.length), l.id).toBe(false);
    expect(isTallLevel(HUB_LEVEL.length)).toBe(false);
  });

  it("a climb is", () => {
    expect(isTallLevel(TALL_TEST_LEVEL.length)).toBe(true);
  });
});

describe("the far backdrop (hills)", () => {
  const worldH = 40 * TILE_SIZE;
  const bottom = worldH - VIEW_HEIGHT;

  it("scrolls sideways at the same slow rate as always", () => {
    expect(farLayer(1000, 0, worldH, false).tileX).toBe(300);
    expect(farLayer(1000, 0, worldH, true).tileX).toBe(300);
  });

  it("is pinned to the bottom of the screen in ordinary levels", () => {
    expect(farLayer(0, 0, 14 * TILE_SIZE, false).y).toBe(VIEW_HEIGHT);
    expect(farLayer(0, 176, 14 * TILE_SIZE, false).y).toBe(VIEW_HEIGHT);
  });

  it("in a tall level, sits at the bottom of the screen at the bottom of the level", () => {
    expect(farLayer(0, bottom, worldH, true).y).toBe(VIEW_HEIGHT);
  });

  it("sinks slowly as Arni climbs, so the ground falls away below", () => {
    const halfway = farLayer(0, bottom / 2, worldH, true).y;
    const top = farLayer(0, 0, worldH, true).y;
    expect(halfway).toBeGreaterThan(VIEW_HEIGHT);
    expect(top).toBeGreaterThan(halfway);
    // slower than the world itself (that's the parallax)
    expect(top - VIEW_HEIGHT).toBeLessThan(bottom);
  });
});

describe("vertical look-ahead", () => {
  const still = { vy: 0, grounded: true, clinging: 0 as const };

  it("ordinary levels keep v1's fixed offset", () => {
    expect(followOffsetY({ ...still, vy: 1100, grounded: false }, false)).toBe(CAMERA.baseOffsetY);
  });

  it("standing still in a tall level is the same as always", () => {
    expect(followOffsetY(still, true)).toBe(CAMERA.baseOffsetY);
  });

  it("falling fast looks down, to see where Arni will land", () => {
    expect(followOffsetY({ vy: 900, grounded: false, clinging: 0 }, true)).toBeLessThan(0);
  });

  it("a short hop doesn't move the camera", () => {
    expect(followOffsetY({ vy: 300, grounded: false, clinging: 0 }, true)).toBe(CAMERA.baseOffsetY);
  });

  it("climbing a wall looks up, to see where it goes", () => {
    expect(followOffsetY({ vy: -230, grounded: false, clinging: 1 }, true)).toBeGreaterThan(CAMERA.baseOffsetY);
  });

  it("flying up on the jet pack looks up too, but not in ordinary levels", () => {
    const jet = { vy: -520, grounded: false, clinging: 0 as const, jetting: true };
    expect(followOffsetY(jet, true)).toBe(CAMERA.lookUpOffsetY);
    expect(followOffsetY(jet, false)).toBe(CAMERA.baseOffsetY);
    expect(followOffsetY({ ...jet, jetting: false }, true)).toBe(CAMERA.baseOffsetY);
  });
});

describe("the tall sandbox", () => {
  it("starts at the bottom and ends at a goal nest near the top", () => {
    const level = parseLevel(TALL_TEST_LEVEL);
    expect(level.playerStart.ty).toBeGreaterThan(level.height - 4);
    const nest = level.spawns.filter((s) => s.kind === "nest")[0];
    expect(nest.ty).toBeLessThan(6);
  });
});
