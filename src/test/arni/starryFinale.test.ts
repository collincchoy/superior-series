import { describe, expect, it } from "vitest";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { FRAME_GOAL } from "../../lib/arni/exit.js";
import { findNest } from "../../lib/arni/goal.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { rideThrough, type RideStep } from "./swirlRide.js";

const rows = levelById("w4b-2")!.rows;
const level = parseLevel(rows);
const street = level.height - 2;
const nest = findNest(level)!;
/** The chain, lowest first. */
const chain = level.swirls.filter((s) => s.tx > 135).sort((a, b) => b.ty - a.ty);
const inside = (p: RideStep, i: number) => Math.hypot(p.x - (chain[i].tx + 0.5), p.y - 0.6 - (chain[i].ty + 0.5)) < chain[i].r - 0.5;

/** Ride up the chain, pressing JUMP `delay` ms after each swirl catches him; from the last one just hold right. */
function climb(delay: number, ms = 16000): RideStep[] {
  let on = -1;
  let since = 0;
  return rideThrough(level, chain[0].tx - 8, ms, (p) => {
    const now = p.grounded ? -1 : chain.findIndex((_, i) => inside(p, i));
    if (now !== on && now >= 0) since = p.t;
    if (now >= 0 || p.grounded) on = now;
    if (p.grounded && p.y < street) return {};
    if (on === chain.length - 1) return { right: true };
    if (on < 0) return { right: p.x < chain[0].tx - 2.4, left: p.x > chain[0].tx + 2 };
    return { jump: p.t - since > delay && (p.t - since - delay) % 3000 < 200 };
  });
}

describe("Starry Night's finale: a chain of swirls up to the frame by the moon", () => {
  it("is three large swirls, each a launch above the last", () => {
    expect(chain.length).toBe(3);
    for (const s of chain) expect(s.r).toBe(5);
  });

  it("the frame stands high up, nowhere near a jump from the street", () => {
    expect(street - nest.ty).toBeGreaterThanOrEqual(15);
  });

  it("from each swirl, a JUMP in at least a third of the turn is caught by the next", () => {
    for (let i = 0; i + 1 < chain.length; i++) {
      const lone = parseLevel(rows.map((r) => r));
      lone.swirls = [chain[i], chain[i + 1]];
      // a stand-in street just under this swirl, so each launch starts from riding it
      lone.height = chain[i].ty + 6;
      let caught = 0;
      let tries = 0;
      for (let at = 2000; at < 5000; at += 50) {
        tries++;
        const path = rideThrough(lone, chain[i].tx - 8, at + 2000, (p) => ({ right: p.t < 1700 && p.x < chain[i].tx - 2.4, jump: p.t >= at && p.t < at + 200 }));
        const end = path[path.length - 1];
        if (Math.hypot(end.x - (chain[i + 1].tx + 0.5), end.y - 0.6 - (chain[i + 1].ty + 0.5)) < 4.5) caught++;
      }
      expect(caught / tries, `swirl ${i + 1}`).toBeGreaterThanOrEqual(0.33);
    }
  });

  it("riding it all the way lands him on the frame's ledge", () => {
    const made = [0, 300, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700].filter((d) => climb(d).some((p) => p.grounded && p.y === nest.ty + 1));
    expect(made.length).toBeGreaterThanOrEqual(3);
  });

  it("missing is safe: solid street under all of it, and nothing that lobs at him", () => {
    for (let tx = 134; tx < level.width; tx++) expect(level.tiles[street][tx], `col ${tx}`).toBe("ground");
    for (const s of level.spawns.filter((sp) => sp.kind === "spotter")) expect(s.tx).toBeLessThan(chain[0].tx - 10);
  });

  it("and no minion can wander in under it: a bush keeps them on the street before it", () => {
    const row = level.tiles[street - 1];
    const left = chain[0].tx - chain[0].r;
    for (const s of level.spawns.filter((sp) => isEnemyKind(sp.kind))) expect(s.tx).toBeLessThan(left);
    expect(row.slice(134, left)).toContain("ground");
  });

  it("the frame is a large one, by the moon: the camera's last view has it left of the moon", () => {
    expect(FRAME_GOAL.width).toBeGreaterThanOrEqual(280);
    // the moon is painted 17 tiles across a 20-tile view (gallery-draw.ts, nightSky)
    const moon = level.width - 20 + 17;
    expect(moon - nest.tx).toBeGreaterThanOrEqual(1);
    expect(moon - nest.tx).toBeLessThanOrEqual(5);
  });
});

describe("Starry Night's amber", () => {
  it("has a heart, a power and some coins, all within reach", () => {
    const held = Object.keys(level.amberContents).map((k) => level.amberContents[k]);
    expect(held).toContain("heart");
    expect(held).toContain("fire");
    expect(rows.join("")).toContain("A");
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});
