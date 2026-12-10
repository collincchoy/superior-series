import { describe, it, expect } from "vitest";
import { farLayer, followOffsetY, isTallLevel, settledScrollY, CAMERA } from "../../lib/arni/camera.js";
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

  it("standing still in a tall level frames Arni low on the screen (the rest offset), where v1's short levels end up at the bottom of the map", () => {
    expect(followOffsetY(still, true)).toBe(CAMERA.tallRestOffsetY);
    expect(CAMERA.tallRestOffsetY).toBeGreaterThan(CAMERA.baseOffsetY);
    // Arni's screen height at rest: between 70% and 85% of the way down (v1's clamped bottom-of-map framing is about 82%; the camera's deadzone moves him a little lower or higher in play)
    const screenY = (CAMERA.tallRestOffsetY + VIEW_HEIGHT / 2) / VIEW_HEIGHT;
    expect(screenY).toBeGreaterThan(0.7);
    expect(screenY).toBeLessThan(0.85);
  });

  it("held framing (a boss arena, a stage pan, a chase) keeps the old offsets exactly", () => {
    expect(followOffsetY(still, true, true)).toBe(CAMERA.baseOffsetY);
    expect(followOffsetY({ vy: -230, grounded: false, clinging: 1 }, true, true)).toBe(CAMERA.lookUpOffsetY);
    expect(followOffsetY({ vy: 900, grounded: false, clinging: 0 }, true, true)).toBe(CAMERA.lookDownOffsetY);
  });

  it("falling fast looks down, to see where Arni will land", () => {
    expect(followOffsetY({ vy: 900, grounded: false, clinging: 0 }, true)).toBeLessThan(0);
  });

  it("a short hop doesn't move the camera", () => {
    expect(followOffsetY({ vy: 300, grounded: false, clinging: 0 }, true)).toBe(CAMERA.tallRestOffsetY);
  });

  it("climbing a wall looks up, to see where it goes", () => {
    expect(followOffsetY({ vy: -230, grounded: false, clinging: 1 }, true)).toBe(CAMERA.tallLookUpOffsetY);
    expect(CAMERA.tallLookUpOffsetY).toBeGreaterThan(CAMERA.tallRestOffsetY);
  });

  it("flying up on the jet pack looks up too, but not in ordinary levels", () => {
    const jet = { vy: -520, grounded: false, clinging: 0 as const, jetting: true };
    expect(followOffsetY(jet, true)).toBe(CAMERA.tallLookUpOffsetY);
    expect(followOffsetY(jet, false)).toBe(CAMERA.baseOffsetY);
    expect(followOffsetY({ ...jet, jetting: false }, true)).toBe(CAMERA.tallRestOffsetY);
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

describe("the tall levels' starting view", () => {
  // Arni's centre at the start: standing on the tile below the start cell.
  const startY = (rows: readonly string[]) => {
    const l = parseLevel(rows);
    return (l.playerStart.ty + 1) * TILE_SIZE - 39;
  };

  it("settledScrollY clamps to the world", () => {
    expect(settledScrollY(100, 200, 40 * TILE_SIZE)).toBe(0);
    expect(settledScrollY(40 * TILE_SIZE, 200, 40 * TILE_SIZE)).toBe(40 * TILE_SIZE - VIEW_HEIGHT);
    expect(settledScrollY(1500, 200, 40 * TILE_SIZE)).toBe(1500 - 200 - VIEW_HEIGHT / 2);
  });

  it("Lava Lake's preview (the old surface above a cave): the start view sits near the live one, not ~3.6 rows lower", () => {
    const def = ALL_LEVELS.find((l) => l.id === "w1-4")!;
    const live = settledScrollY(startY(def.rows), CAMERA.baseOffsetY, def.rows.length * TILE_SIZE);
    const before = settledScrollY(startY(def.previewRows!), CAMERA.baseOffsetY, def.previewRows!.length * TILE_SIZE);
    const after = settledScrollY(startY(def.previewRows!), CAMERA.tallRestOffsetY, def.previewRows!.length * TILE_SIZE);
    expect(live).toBe(176);
    expect(before - live).toBeGreaterThan(2 * TILE_SIZE); // the old framing: far lower than live (the camera's deadzone adds another row or so in play: 408 against 176)
    expect(Math.abs(after - live)).toBeLessThan(TILE_SIZE); // now: within a row of live
  });

  it("every tall preview level starts with Arni between 55% and 90% of the way down the screen, or clamped by the level's top or bottom", () => {
    for (const d of ALL_LEVELS) {
      const rows = d.previewRows ?? d.rows;
      if (!isTallLevel(rows.length)) continue;
      const y = startY(rows);
      const scroll = settledScrollY(y, CAMERA.tallRestOffsetY, rows.length * TILE_SIZE);
      const frac = (y - scroll) / VIEW_HEIGHT;
      const clamped = scroll === 0 || scroll === rows.length * TILE_SIZE - VIEW_HEIGHT;
      expect(clamped || (frac > 0.55 && frac < 0.9), `${d.id} at ${frac.toFixed(2)}`).toBe(true);
    }
  });
});
