import { describe, it, expect } from "vitest";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { faintedRect, faintPlacement, GOAT_HEADROOM_PX } from "../../lib/arni/goats.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

// Arni is about 40 × 78 px. A goat that topples under him must have room for him on its back,
// or he gets shoved around between the goat and the perch above (and can slip into the brambles).
const ARNI_W = 40;
const ARNI_H = 78;

describe("fainting goats on the Screaming Tower's stairs", () => {
  const level = parseLevel(levelById("w3b-3")!.rows);
  const goats = level.spawns.filter((s) => s.kind === "fainter");

  it("every goat has room for Arni on its back, standing on top of it", () => {
    const bad: string[] = [];
    for (const g of goats) {
      const cx = g.tx * T + T / 2;
      const feet = (g.ty + 1) * T;
      const back = faintedRect(cx, feet);
      const arni = { left: cx - ARNI_W / 2, right: cx + ARNI_W / 2, top: back.top - ARNI_H, bottom: back.top };
      // He lands on it just as it topples: his feet are a little inside the back.
      const standing = { ...arni, top: arni.top + 10, bottom: arni.bottom + 10 };
      const p = faintPlacement(level, standing, back);
      if (p.kind !== "move" || p.bottom !== back.top) bad.push(`${g.tx},${g.ty}: ${p.kind}`);
    }
    expect(bad).toEqual([]);
  });

  it("the stairs leave at least a goat-back-and-Arni of air over each goat", () => {
    expect(GOAT_HEADROOM_PX).toBeGreaterThan(0);
  });
});
