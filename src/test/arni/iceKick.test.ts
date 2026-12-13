import { describe, it, expect } from "vitest";
import { BANANA_SPLIT, SPLIT, type SplitState } from "../../lib/arni/bananaSplit.js";
import type { BossSense } from "../../lib/arni/bossDef.js";
import { KICK, kickDir, startKick, stepKick, type KickedBlock } from "../../lib/arni/iceBreath.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

// ── Kicking a frozen minion ───────────────────────────────────────

/** A flat floor whose top is at y = 10 tiles, with a wall from x = 20 tiles. */
const floorAndWall = (l: number, t: number, r: number, b: number): boolean => b > 10 * T || r > 20 * T;
const floorOnly = (_l: number, _t: number, _r: number, b: number): boolean => b > 10 * T;

function slide(k: KickedBlock, ms: number, solid = floorAndWall, bottom = 30 * T): { k: KickedBlock; end: string | null } {
  let end: string | null = null;
  for (let t = 0; t < ms && !end; t += 16) {
    const out = stepKick(k, 16, solid, bottom);
    k = out.block;
    end = out.end;
  }
  return { k, end };
}

describe("kicking a frozen minion (whip on an ice block)", () => {
  it("goes away from Arni, or the way he faces when he's right on top of it", () => {
    expect(kickDir(500, 400, -1)).toBe(1);
    expect(kickDir(300, 400, 1)).toBe(-1);
    expect(kickDir(402, 400, -1)).toBe(-1);
  });

  it("slides along the ground the way it was kicked", () => {
    const { k, end } = slide(startKick(5 * T, 10 * T, 1), 300);
    expect(end).toBeNull();
    expect(k.x).toBeGreaterThan(5 * T + 100);
    expect(k.feetY).toBe(10 * T);
  });

  it("shatters when it hits a wall, stopped short of it", () => {
    const { k, end } = slide(startKick(15 * T, 10 * T, 1), 3000);
    expect(end).toBe("wall");
    expect(k.x + T / 2).toBeLessThanOrEqual(20 * T + 1);
  });

  it("shatters once it has slid as far as it goes", () => {
    const { k, end } = slide(startKick(0, 10 * T, 1), 10_000, floorOnly);
    expect(end).toBe("far");
    expect(k.travelled).toBeGreaterThanOrEqual(KICK.maxPx);
  });

  it("drops off a ledge and keeps sliding on the ground below", () => {
    // A ledge (top at 6 tiles) up to x = 8 tiles, the floor (top at 10 tiles) after it.
    const ledge = (l: number, _t: number, _r: number, b: number) => b > 10 * T || (l < 8 * T && b > 6 * T);
    const { k, end } = slide(startKick(6 * T, 6 * T, 1), 900, ledge);
    expect(end).toBeNull();
    expect(k.feetY).toBe(10 * T);
    expect(k.x).toBeGreaterThan(9 * T);
  });

  it("is gone if it falls out of the bottom of the level", () => {
    // The floor stops at x = 8 tiles: past it, nothing.
    const pit = (_l: number, _t: number, r: number, b: number) => b > 10 * T && r < 8 * T;
    const { end } = slide(startKick(6 * T, 10 * T, 1), 4000, pit, 14 * T);
    expect(end).toBe("fell");
  });
});

// ── Banana Split: curling and freezing the slide ─────────────────

const B = BANANA_SPLIT;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });

function run(s: SplitState, ms: number, sn: BossSense = sense()): { s: SplitState; events: string[] } {
  const events: string[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = B.step(s, sn, 16);
    s = out.state;
    events.push(...out.events);
  }
  return { s, events };
}
const sliding = (s: SplitState) => run(s, SPLIT.introMs + 50).s;
const dizzy = (s: SplitState) => run(sliding(s), 32, sense({ wallAhead: true })).s;
function splitAndLand(s: SplitState, arniDx = 0): SplitState {
  let x = B.hit(dizzy(s)).state;
  for (let i = 0; i < 400 && !B.parts(x).every((p) => p.vulnerable); i++) x = B.step(x, sense({ arniDx }), 16).state;
  return x;
}
/** Both halves landed either side of Arni, the left one (0) frozen. */
const leftFrozen = (s = B.initial(6, {})) => B.freezePart!(splitAndLand(s), 0).state;
const bounds = { partBounds: { left: -900, right: 900 } };

describe("Banana Split: curling a frozen half", () => {
  it("only a frozen half can be kicked", () => {
    expect(B.kickPart!(splitAndLand(B.initial(6, {})), 0, 1).result).toBe("immune");
    expect(B.kickPart!(leftFrozen(), 0, 1).result).toBe("kicked");
    expect(B.kickPart!(leftFrozen(), 1, -1).result).toBe("immune");
  });

  it("a kicked half slides, harmless, the way it was kicked", () => {
    const s = B.kickPart!(leftFrozen(), 0, 1).state;
    const before = B.parts(s)[0].dx;
    const after = B.parts(B.step(s, sense({ arniDx: 0, ...bounds }), 16).state)[0];
    expect(after.dx).toBeGreaterThan(before);
    expect(after.harmless).toBe(true);
    expect(after.vulnerable).toBe(false);
  });

  it("knocks both halves down when it reaches the other one: the round ends at once", () => {
    const s = B.kickPart!(leftFrozen(), 0, 1).state;
    const { s: out, events } = run(s, 1500, sense({ arniDx: 0, ...bounds }));
    expect(events).toContain("curl");
    expect(B.mode(out)).not.toBe("split");
    expect(B.hitsLeft(out)).toBe(B.hitsLeft(s) - 2);
  });

  it("beats him outright if that was his last round", () => {
    let s = B.initial(6, {});
    // Round 1 the normal way: both halves whipped.
    let x = splitAndLand(s);
    x = B.hitPart(B.hitPart(x, 0).state, 1).state;
    x = run(x, SPLIT.rejoinMs + 50, sense({ arniDx: 0 })).s;
    s = leftFrozen(x);
    expect(B.round(s)).toBe(B.initial(6, {}).rounds - 1);
    const { s: out } = run(B.kickPart!(s, 0, 1).state, 1500, sense({ arniDx: 0, ...bounds }));
    expect(B.defeated(out)).toBe(true);
  });

  it("kicked away from the other half, it shatters on the wall and only that half goes down", () => {
    const s = B.kickPart!(leftFrozen(), 0, -1).state;
    const { s: out, events } = run(s, 3000, sense({ arniDx: 0, partBounds: { left: -400, right: 900 } }));
    expect(events).toContain("curlWall");
    const [a, b] = B.parts(out);
    expect(a.down).toBe(true);
    expect(b.down).toBe(false);
  });

  it("kicked along a ledge, it still knocks over the other half standing on the lake below it", () => {
    let s = B.kickPart!(leftFrozen(), 0, 1).state;
    s = { ...s, halves: s.halves.map((h, i) => (i === 0 ? { ...h, rise: 2 * 64, dx: s.halves[1].dx - 40 } : h)) };
    const ledge = { ledgeAt: (dx: number) => (dx < s.halves[1].dx + 200 ? 2 * 64 : 0) };
    expect(B.step(s, sense({ arniDx: 0, ...bounds, ...ledge }), 16).events).toContain("curl");
  });

  it("slides on along the lake under a ledge (it doesn't pop up onto it)", () => {
    const s = B.kickPart!(leftFrozen(), 0, -1).state;
    const ledge = { ledgeAt: () => 2 * 64 };
    const out = run(s, 200, sense({ arniDx: 0, ...bounds, ...ledge })).s;
    expect(B.parts(out)[0].dy).toBe(0);
  });

  it("passes under the other half while it's high in a hop", () => {
    // The right half is mid-hop right where the kicked half slides by.
    let s = B.kickPart!(leftFrozen(), 0, 1).state;
    s = { ...s, halves: s.halves.map((h, i) => (i === 1 ? { ...h, phase: "hop" as const, from: h.dx, to: h.dx, fromRise: 0, toRise: 0, t: 300 } : h)) };
    const hit = B.step({ ...s, halves: s.halves.map((h, i) => (i === 0 ? { ...h, dx: s.halves[1].dx - 10 } : h)) }, sense({ arniDx: 0, ...bounds }), 16);
    expect(hit.events).not.toContain("curl");
  });
});

describe("Banana Split: ice breath on the slide", () => {
  it("freezes him to the lake mid-slide: he stops dizzy where he is, open to a hit", () => {
    const s = sliding(B.initial(6, {}));
    expect(B.mode(s)).toBe("slide");
    const out = B.freeze!(s);
    expect(out.result).toBe("frozen");
    expect(B.mode(out.state)).toBe("dizzy");
    expect(B.vulnerable(out.state)).toBe(true);
    expect(B.harmless(out.state)).toBe(true);
    expect(B.frozen!(out.state)).toBe(true);
    expect(B.step(out.state, sense(), 16).vx).toBe(0);
  });

  it("the ice is gone once he's hit or he slides again", () => {
    const frozen = B.freeze!(sliding(B.initial(6, {}))).state;
    expect(B.frozen!(B.hit(frozen).state)).toBe(false);
    const thawed = run(frozen, SPLIT.dizzyMs + 100).s;
    expect(B.mode(thawed)).toBe("slide");
    expect(B.frozen!(thawed)).toBe(false);
  });

  it("does nothing outside the slide", () => {
    expect(B.freeze!(B.initial(6, {})).result).toBe("immune");
    expect(B.freeze!(dizzy(B.initial(6, {}))).result).toBe("immune");
    expect(B.freeze!(splitAndLand(B.initial(6, {}))).result).toBe("immune");
  });
});
