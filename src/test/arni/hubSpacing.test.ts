import { describe, expect, it } from "vitest";
import { DECORATIONS } from "../../lib/arni/decorations";
import { hubDoors } from "../../lib/arni/hub";
import { FURNITURE_SPOTS, TIME_BOARD, TROPHY_BOARD, WISH_STAND } from "../../lib/arni/hubLayout";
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
    { id: TROPHY_BOARD.id, ty: TROPHY_BOARD.groundTy, ...span(TROPHY_BOARD.x, TROPHY_BOARD.width) },
    { id: TIME_BOARD.id, ty: TIME_BOARD.groundTy, ...span(TIME_BOARD.x, TIME_BOARD.width) },
    { id: WISH_STAND.id, ty: WISH_STAND.groundTy, ...span(WISH_STAND.x, WISH_STAND.width) },
    // Reserved for E3's hub furniture: nothing else may stand on them.
    ...FURNITURE_SPOTS.map((f) => ({ id: f.id, ty: f.groundTy, ...span(f.x, f.width) })),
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

describe("the nest keeper and the board", () => {
  it("the board stands clear of the nest keeper (she stands 200 px right of the nest)", () => {
    const level = parseLevel(HUB_LEVEL);
    const nest = level.spawns.filter((s) => s.kind === "babyNest")[0];
    const keeperRight = (nest.tx + 0.5) * TILE + 200 + 64;
    expect(TROPHY_BOARD.x - TROPHY_BOARD.width / 2 - keeperRight).toBeGreaterThanOrEqual(0);
  });

  it("the whole right end is used: a decoration stands within 3 tiles of the last open ground", () => {
    const level = parseLevel(HUB_LEVEL);
    const right = Math.max(...DECORATIONS.filter((d) => !d.hang).map((d) => d.x + d.width / 2));
    expect(right).toBeGreaterThan((level.width - 3.5) * TILE);
  });
});
