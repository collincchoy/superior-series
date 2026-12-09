import { describe, expect, it } from "vitest";
import { DECORATIONS } from "../../lib/arni/decorations";
import { hubDoors } from "../../lib/arni/hub";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel";
import { parseLevel } from "../../lib/arni/level/parseLevel";

const TILE = 64;
const span = (x: number, w: number) => ({ left: x - w / 2, right: x + w / 2 });

describe("hub spacing: a tile of air between everything on the ground", () => {
  const level = parseLevel(HUB_LEVEL);
  const things = [
    // Door, nest and shop widths are the ones the hub scene draws them at.
    ...hubDoors(level).map((d) => ({ id: `door ${d.world}`, ty: d.ty, ...span((d.tx + 0.5) * TILE, 112) })),
    ...level.spawns.filter((s) => s.kind === "babyNest").map((s) => ({ id: "nest", ty: s.ty, ...span((s.tx + 0.5) * TILE, 256) })),
    ...level.spawns.filter((s) => s.kind === "shop").map((s) => ({ id: "shop", ty: s.ty, ...span((s.tx + 0.5) * TILE, 224) })),
    ...DECORATIONS.filter((d) => !d.hang && !d.floor).map((d) => ({ id: d.id, ty: d.groundTy, ...span(d.x, d.width) })),
  ];

  it("no two overlap or sit closer than 64 px (same row)", () => {
    for (const a of things) {
      for (const b of things) {
        if (a === b || a.ty !== b.ty) continue;
        const gap = Math.max(b.left - a.right, a.left - b.right);
        expect(gap, `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(TILE);
      }
    }
  });
});
