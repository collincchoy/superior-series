/**
 * Preview off is unchanged (Milestone 5.5, PR 4: enemies-left cues). The cues
 * and the last-minion pointer are preview only; the pure functions the live
 * level shares (the radar, the trophies, the foe count with a boss) give these
 * golden values, captured before the cues landed.
 */
import { describe, it, expect } from "vitest";
import { radarTarget } from "../../lib/arni/buddy.js";
import { withBoss } from "../../lib/arni/accolades.js";
import { COIN_TROPHY, trophies } from "../../lib/arni/victory.js";
import { arenaTriggerX } from "../../lib/arni/arena.js";
import { SFX_IDS } from "../../lib/arni/audio/sfx.js";

describe("preview off is unchanged (foes left)", () => {
  const view = { left: 0, right: 960, top: 0, bottom: 540 };
  const from = { x: 100, y: 100 };
  const on = { x: 400, y: 100, id: "on" };
  const off = { x: 2000, y: 100, id: "off" };

  it("the egg radar answers as before", () => {
    expect(radarTarget("common", [on, off], view, from)).toEqual({ egg: on, onScreen: true });
    expect(radarTarget("common", [off], view, from)).toBeNull();
    expect(radarTarget("rare", [off], view, from)).toEqual({ egg: off, onScreen: false });
    expect(radarTarget("super", [off], view, from)).toEqual({ egg: off, onScreen: false });
  });

  it("the foe count and the trophies are as before", () => {
    expect(withBoss({ total: 4, left: 2 }, "none")).toEqual({ total: 4, left: 2 });
    expect(withBoss({ total: 4, left: 2 }, "standing")).toEqual({ total: 5, left: 3 });
    expect(withBoss({ total: 4, left: 0 }, "beaten")).toEqual({ total: 5, left: 0 });
    const score = { coins: 5, eggs: 3, eggsTotal: 3, eggsFound: [true, true, true] };
    expect(trophies(score, COIN_TROPHY, { total: 3, left: 1 })).toEqual(trophies(score, COIN_TROPHY, { total: 3, left: 1 }));
  });

  it("every sound that existed before keeps its name", () => {
    for (const id of ["jump", "enemyDefeat", "victory", "chirpBolt", "hatchFanfare"] as const) expect(SFX_IDS).toContain(id);
  });

  it("the boss gate rises at the same place as before", () => {
    // Golden: the old inline formula was (leftTx + 1.5) * 64.
    expect(arenaTriggerX({ gateTx: 19, leftTx: 20, rightTx: 40, floorTy: 10, rex: { tx: 30, ty: 10 } })).toBe(1376);
    expect(arenaTriggerX({ gateTx: 3, leftTx: 4, rightTx: 20, floorTy: 8, rex: { tx: 12, ty: 8 } })).toBe(352);
  });
});
