import { describe, expect, it } from "vitest";
import { RESET_TILES, TOP_SPEED, minionsToReset, reachTiles, type ResetCandidate } from "../../lib/arni/respawnReset.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import type { MinionKind } from "../../lib/arni/enemyAi.js";

const T = TILE_SIZE;
const spot = { x: 100 * T + T / 2, y: 20 * T };
const arni = { left: spot.x - 20, right: spot.x + 20, top: spot.y - 60, bottom: spot.y };

/** A living placed foe whose current and placed positions are `dx` tiles right of the spot. */
function foe(dx: number, over: Partial<ResetCandidate> = {}): ResetCandidate {
  const x = spot.x + dx * T;
  const rect = { left: x - 20, right: x + 20, top: spot.y - 50, bottom: spot.y };
  return { x, y: spot.y, placedAt: { x, y: spot.y }, placedRect: rect, alive: true, fainted: false, ...over };
}
const run = (c: ResetCandidate[], o: Partial<Parameters<typeof minionsToReset>[2]> = {}) =>
  minionsToReset(spot, c, { preview: true, arni, arena: null, ...o });

describe("respawn reset: the ring covers every minion's 3 s reach", () => {
  it("RESET_TILES is at least the reach of every kind in CALM_MS, with a margin", () => {
    for (const k of Object.keys(TOP_SPEED) as MinionKind[]) expect(RESET_TILES, k).toBeGreaterThanOrEqual(Math.ceil(reachTiles(k)) + 1);
  });
  it("is not the old hand-picked 10: a Peelback mid-charge (430 px/s) covers 20 tiles in 3 s, a Billy Ram 24", () => {
    expect(RESET_TILES).toBeGreaterThan(10);
    expect(reachTiles("peelback")).toBeGreaterThan(20);
    // the reviewer's repro: a Peelback mid-charge 11.4 tiles from the spot resets
    expect(run([foe(11.4)])).toEqual([0]);
  });
});

describe("respawn reset: which foes go back to their placed spot", () => {
  it("resets living placed foes within RESET_TILES of the spot, either side", () => {
    expect(run([foe(4), foe(-7), foe(RESET_TILES), foe(RESET_TILES + 1), foe(-RESET_TILES - 2)])).toEqual([0, 1, 2]);
  });
  it("counts a foe that wandered close, or one placed close that wandered off", () => {
    const wandered = foe(30, { placedAt: { x: spot.x + 8 * T, y: spot.y }, placedRect: { left: spot.x + 8 * T - 20, right: spot.x + 8 * T + 20, top: 0, bottom: 5 } });
    const chased = foe(3, { placedAt: { x: spot.x + 40 * T, y: spot.y }, placedRect: { left: spot.x + 40 * T, right: spot.x + 40 * T + 40, top: 0, bottom: 5 } });
    expect(run([wandered, chased])).toEqual([0, 1]);
  });
  it("ignores foes far above or below", () => {
    expect(run([foe(2, { y: spot.y - 30 * T, placedAt: { x: spot.x + 2 * T, y: spot.y - 30 * T } })])).toEqual([]);
  });
  it("never revives a defeated or removed minion", () => {
    expect(run([foe(3, { alive: false }), foe(3)])).toEqual([1]);
  });
  it("leaves boss summons and mush splits alone (no placed spot)", () => {
    expect(run([foe(3, { placedAt: null }), foe(3)])).toEqual([1]);
  });
  it("leaves a fainted goat lying", () => {
    expect(run([foe(3, { fainted: true })])).toEqual([]);
  });
  it("does nothing with the preview off", () => {
    expect(run([foe(3), foe(5)], { preview: false })).toEqual([]);
  });
  it("skips a foe whose placed spot overlaps Arni", () => {
    const onArni = foe(0, { placedRect: { left: arni.left + 5, right: arni.right + 5, top: arni.top, bottom: arni.bottom } });
    expect(run([onArni, foe(2)])).toEqual([1]);
  });
  it("leaves foes in a boss arena during a fight, but not outside it or before the fight", () => {
    const arena = { left: spot.x + 2 * T, right: spot.x + 20 * T };
    expect(run([foe(1), foe(5), foe(-3)], { arena })).toEqual([0, 2]);
    expect(run([foe(1), foe(5)], { arena: null })).toEqual([0, 1]);
  });
  it("does not change how many foes are left (selection only reads the flags)", () => {
    const cs = [foe(3), foe(4, { alive: false }), foe(5)];
    const before = cs.filter((c) => c.alive).length;
    run(cs);
    expect(cs.filter((c) => c.alive).length).toBe(before);
  });
});
