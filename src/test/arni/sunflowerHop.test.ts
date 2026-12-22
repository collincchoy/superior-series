import { describe, expect, it } from "vitest";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { SUNFLOWER } from "../../lib/arni/droop.js";
import { emptyInput } from "../../lib/arni/input.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { initialPlayer, stepPlayer } from "../../lib/arni/player.js";

/** Half of Arni's standing width. */
const HALF_W = 22;
const STEP_MS = 16;

interface Head {
  cx: number;
  top: number;
}

const heads: Head[] = parseLevel(levelById("w4b-1")!.rows)
  .spawns.filter((s) => s.kind === "sunflower")
  .map((s) => ({ cx: (s.tx + SUNFLOWER.widthTiles / 2) * T, top: s.ty * T }));

/** Flowers a hop apart, in order: each pair is one hop. */
const hops = (rows: (h: Head) => boolean): [Head, Head][] => {
  const row = heads.filter(rows).sort((a, b) => a.cx - b.cx);
  return row.slice(1).map((h, i): [Head, Head] => [row[i], h]);
};

/** One hop: a jump from `off` px right of the flower's middle, held `holdMs`, steering right until over the next. */
function lands(from: Head, to: Head, off: number, vx: number, holdMs: number): boolean {
  let x = from.cx + off;
  let y = from.top;
  let s = { ...initialPlayer(), vx };
  let grounded = true;
  for (let t = 0; t < 2000; t += STEP_MS) {
    s = stepPlayer(s, { ...emptyInput(), right: x < to.cx, jump: t < holdMs }, { grounded, canStand: true, vx: s.vx, vy: s.vy }, STEP_MS).state;
    grounded = false;
    const fromY = y;
    x += (s.vx * STEP_MS) / 1000;
    y += (s.vy * STEP_MS) / 1000;
    if (s.vy >= 0 && fromY <= to.top + 1 && y >= to.top && Math.abs(x - to.cx) < SUNFLOWER.bodyWidthPx / 2 + HALF_W) return true;
    if (y > Math.max(from.top, to.top) + T) return false;
  }
  return false;
}

describe("hopping from sunflower to sunflower (playtest 2026-12-21)", () => {
  const pit = hops((h) => h.top > 10 * T && h.cx > 36 * T && h.cx < 60 * T);
  const high = hops((h) => h.top < 8 * T);
  const road = hops((h) => h.top === 9 * T);

  it("covers the pit's chain and the high road", () => {
    expect(pit.length).toBeGreaterThanOrEqual(3);
    expect(high.length).toBeGreaterThanOrEqual(2);
    expect(road.length).toBeGreaterThanOrEqual(6);
  });

  for (const [name, chain] of [["pit", pit], ["high road", high], ["the road over the field", road]] as const)
    chain.forEach(([a, b], i) => {
      it(`${name}, hop ${i + 1}: a full jump from a standstill anywhere on the flower makes it, its near side too`, () => {
        for (const off of [-30, -15, 0, 15, 30, 48]) expect(lands(a, b, off, 0, 350), `from ${off}px`).toBe(true);
      });
      it(`${name}, hop ${i + 1}: so does a running jump from anywhere on the flower`, () => {
        for (const off of [-36, -18, 0, 18, 36, 54]) expect(lands(a, b, off, 340, 350), `from ${off}px`).toBe(true);
      });
    });
});
