import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach } from "../../lib/arni/level/reachability.js";
import { superJumpHintNear, superJumpHintText, superJumpReady } from "../../lib/arni/superJumpHint.js";
import { emptyInput } from "../../lib/arni/input.js";
import { initialPlayer, stepPlayer } from "../../lib/arni/player.js";
import { TUNING } from "../../lib/arni/tuning.js";

const wall = { tx: 73, ty: 11 };
/** Arni's box, centered on tile column `tx`, his feet on the top of row `ty`. */
const arni = (tx: number, ty: number) => {
  const x = (tx + 0.5) * TILE_SIZE;
  return { left: x - 22, right: x + 22, top: ty * TILE_SIZE - 78, bottom: ty * TILE_SIZE };
};

describe("the super jump prompt", () => {
  it("stands at level 1's wall, which only a super jump clears, on both maps", () => {
    const def = LEVELS[0];
    expect(def.superJumpWall).toEqual(wall);
    for (const preview of [false, true]) {
      const { tiles } = parseLevel(levelRows(def, preview));
      let height = 0;
      while (tiles[wall.ty - height][wall.tx] === "ground") height++;
      expect(tiles[wall.ty + 1][wall.tx - 1]).toBe("ground");
      expect(tiles[wall.ty][wall.tx - 1]).toBeNull();
      expect(height).toBeGreaterThan(jumpReach().rise);
      expect(height).toBeLessThanOrEqual(jumpReach().chargedRise);
    }
  });

  it("says to hold down, then to jump, with the controls the player has", () => {
    expect(superJumpHintText(false, false)).toBe("Super jump: hold ↓");
    expect(superJumpHintText(false, true)).toBe("Keep holding ↓ and jump!");
    expect(superJumpHintText(true, false)).toBe("Super jump: hold ▼");
    expect(superJumpHintText(true, true)).toBe("Keep holding ▼ and JUMP!");
  });

  it("says to jump only once the charge is full, so the jump clears the wall", () => {
    const input = { ...emptyInput(), down: true };
    const env = { grounded: true, canStand: true, vx: 0, vy: 0 };
    let s = { ...initialPlayer(), grounded: true };
    expect(superJumpReady(s)).toBe(false);
    let ms = 0;
    while (!superJumpReady(s) && ms < 2000) {
      s = stepPlayer(s, input, env, 16).state;
      ms += 16;
    }
    expect(ms).toBeGreaterThanOrEqual(TUNING.chargeMaxMs);
    expect(ms).toBeLessThan(TUNING.chargeMaxMs + 50);
    const jump = stepPlayer(s, { ...input, jump: true }, env, 16);
    expect(jump.events).toContain("chargedJump");
  });

  it("shows on the near side of the wall, on the ground or jumping at it", () => {
    expect(superJumpHintNear(wall, arni(71, 12))).toBe(true);
    expect(superJumpHintNear(wall, arni(66, 12))).toBe(true);
    expect(superJumpHintNear(wall, arni(71, 9.2))).toBe(true);
  });

  it("stays hidden far away, and once Arni is on or over the wall", () => {
    expect(superJumpHintNear(wall, arni(60, 12))).toBe(false);
    expect(superJumpHintNear(wall, arni(73, 8))).toBe(false);
    expect(superJumpHintNear(wall, arni(75, 12))).toBe(false);
  });
});
