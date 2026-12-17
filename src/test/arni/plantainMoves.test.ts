import { describe, it, expect } from "vitest";
import { arniInTheWay, BOW_DX, NEST_OFFSET, PLANTAIN, PLANTAIN_BOSS, shotFor, type PlantainState } from "../../lib/arni/plantain.js";
import type { BossAction, BossSense } from "../../lib/arni/bossDef.js";
import { CANNON, canReflect, ballDangerous, launchBall, rollBall, skipBall, stepBall, type Ball } from "../../lib/arni/cannon.js";
import { LEVEL_W4_5 } from "../../lib/arni/level/levels/w4-5.js";
import { parseLevel, spawnPoint } from "../../lib/arni/level/parseLevel.js";
import { findArena } from "../../lib/arni/arena.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

/**
 * Captain Plantain on the move (the playtest rework): he paces his post, swings across the hold
 * on a rope, and mixes his shots per phase: rollers on the dry deck, skippers once it floods,
 * and a rake of skippers across the surface from the crow's nest.
 */
const B = PLANTAIN_BOSS;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });

interface Run {
  s: PlantainState;
  events: string[];
  actions: BossAction[];
  vxs: number[];
}
/** Step `ms`; `sn` may follow the boss (so `homeDx` tracks where he is). */
function run(s: PlantainState, ms: number, sn: BossSense | ((s: PlantainState) => BossSense) = sense()): Run {
  const events: string[] = [];
  const actions: BossAction[] = [];
  const vxs: number[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = B.step(s, typeof sn === "function" ? sn(s) : sn, 16);
    s = out.state;
    events.push(...out.events);
    actions.push(...out.actions);
    vxs.push(out.vx);
  }
  return { s, events, actions, vxs };
}
const cannons = (r: Run) => r.actions.filter((a): a is Extract<BossAction, { kind: "cannon" }> => a.kind === "cannon");
/** A sense that puts him exactly at his post (stern = home, bow = BOW_DX from home), Arni far to the left. */
const atPost = (s: PlantainState) => sense({ homeDx: -s.postX, arniDx: s.post === "bow" ? 200 : -200 });

function finishPhase(s: PlantainState): PlantainState {
  for (let i = 0; i < s.cfg.hitsPerPhase; i++) {
    s = run(s, PLANTAIN.introMs + 100).s;
    // Wait out a swing, if one is under way: he can only be stunned on his feet.
    while (s.mode === "swing") s = run(s, 100).s;
    s = B.hit(s, "reflect").state;
    s = B.hit(s, "whip").state;
  }
  return run(s, PLANTAIN.hurtMs + PLANTAIN.warnMs + PLANTAIN.floodMs + 100).s;
}

describe("his shots, by phase", () => {
  it("phase 1 (dry deck): two cannonballs, then a roller along the deck", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => shotFor(1, n))).toEqual(["ball", "ball", "roll", "ball", "ball", "roll"]);
  });
  it("phase 2 (flooded): a ball, then a skipper over the water (no rollers: they would sink)", () => {
    expect([0, 1, 2, 3].map((n) => shotFor(2, n))).toEqual(["ball", "skip", "ball", "skip"]);
  });
  it("phase 3 (crow's nest): a ball, then a rake of skippers across the surface", () => {
    expect([0, 1, 2, 3].map((n) => shotFor(3, n))).toEqual(["ball", "rake", "ball", "rake"]);
  });

  it("calls out the roller as he aims it, then rolls it at Arni along the deck", () => {
    const r = run(B.initial(5, {}), 30000, atPost);
    const shots = cannons(r);
    const roll = shots.find((a) => a.shot === "roll");
    expect(roll).toBeDefined();
    expect(r.events).toContain("aimRoll");
    // Two plain balls come first.
    expect(shots.slice(0, 2).every((a) => a.shot === undefined)).toBe(true);
  });

  it("phase 3 rakes three skippers across the water, a beat apart", () => {
    let s = finishPhase(finishPhase(B.initial(5, {})));
    expect(s.phase).toBe(3);
    s = run(s, PLANTAIN.perchSettleMs + 50).s;
    const r = run(s, 20000);
    expect(r.events).toContain("aimRake");
    const skips: number[] = [];
    let t = 0;
    s = run(s, 0).s;
    for (let i = 0; i < 20000 / 16 && skips.length < 3; i++) {
      const out = B.step(s, sense(), 16);
      s = out.state;
      t += 16;
      if (out.actions.some((a) => a.kind === "cannon" && a.shot === "skip")) skips.push(t);
    }
    expect(skips).toHaveLength(3);
    expect(skips[1] - skips[0]).toBeGreaterThanOrEqual(200);
    expect(skips[2] - skips[1]).toBeGreaterThanOrEqual(200);
  });
});

describe("he moves", () => {
  it("paces his post while he reloads, never far from it", () => {
    const s = run(B.initial(5, {}), PLANTAIN.introMs + 50).s;
    expect(s.mode).toBe("reload");
    // Off his post to the right: he walks back left; off to the left: right.
    expect(B.step(s, sense({ homeDx: -(PLANTAIN.paceRange + 10) }), 16).vx).toBeLessThan(0);
    expect(B.step(s, sense({ homeDx: PLANTAIN.paceRange + 10 }), 16).vx).toBeGreaterThan(0);
    const r = run(s, 1500, atPost);
    expect(r.vxs.some((v) => v !== 0)).toBe(true);
    expect(Math.max(...r.vxs.map(Math.abs))).toBeLessThanOrEqual(PLANTAIN.paceSpeed);
  });

  it("swings across the hold to the other deck after every second shot, harmless and unhittable on the rope", () => {
    const r = run(B.initial(5, {}), 30000, atPost);
    const swings = r.actions.filter((a): a is Extract<BossAction, { kind: "ropeSwing" }> => a.kind === "ropeSwing");
    expect(swings.length).toBeGreaterThanOrEqual(2);
    // Stern to bow, then back.
    expect(swings[0].dx).toBe(BOW_DX);
    expect(swings[1].dx).toBe(-BOW_DX);
    expect(swings[0].ms).toBe(PLANTAIN.swingMs);
    expect(r.events).toContain("swing");
    // Two shots before each swing.
    const order = r.actions.filter((a) => a.kind === "cannon" || a.kind === "ropeSwing").map((a) => a.kind);
    expect(order.slice(0, 6)).toEqual(["cannon", "cannon", "ropeSwing", "cannon", "cannon", "ropeSwing"]);

    let s = run(B.initial(5, {}), PLANTAIN.introMs + 50).s;
    for (let i = 0; i < 2000 && s.mode !== "swing"; i++) s = B.step(s, atPost(s), 16).state;
    expect(s.mode).toBe("swing");
    expect(B.harmless(s)).toBe(true);
    expect(B.hit(s, "reflect").result).toBe("immune");
    expect(B.step(s, atPost(s), 16).vx).toBe(0);
    const landed = run(s, PLANTAIN.swingMs + 50, atPost).s;
    expect(landed.post).toBe("bow");
    expect(landed.mode).toBe("reload");
  });

  it("never swings down onto Arni: if Arni stands on the far post, he lands beside him instead", () => {
    // Arni right on the bow post (where a player often waits).
    const arniAt = BOW_DX;
    const r = run(B.initial(5, {}), 20000, (s) => sense({ homeDx: -s.postX, arniDx: arniAt - s.postX, arniDy: 0 }));
    const swing = r.actions.find((a): a is Extract<BossAction, { kind: "ropeSwing" }> => a.kind === "ropeSwing");
    expect(swing).toBeDefined();
    expect(swing!.dx).not.toBe(BOW_DX);
    expect(Math.abs(swing!.dx - BOW_DX)).toBeLessThanOrEqual(PLANTAIN.landSlack);
    expect(arniInTheWay(arniAt - swing!.dx, 0)).toBe(false);
  });

  it("paces around where he landed, not back into Arni on the post", () => {
    let s = run(B.initial(5, {}), PLANTAIN.introMs + 50).s;
    s = { ...s, post: "bow", postX: BOW_DX + PLANTAIN.landSlack };
    expect(B.step(s, sense({ homeDx: -(BOW_DX + PLANTAIN.landSlack) }), 16).vx).not.toBe(0);
    const r = run(s, 3000, (st) => sense({ homeDx: -st.postX }));
    expect(r.s.postX).toBe(BOW_DX + PLANTAIN.landSlack);
  });

  it("even with Arni right beside him, a swing never lands on Arni", () => {
    // Arni hovering over every spot at once can't happen; fake it with a sense that always says "in the way".
    const r = run(B.initial(5, {}), 20000, (s) => sense({ homeDx: -s.postX, arniDx: 0, arniDy: 0 }));
    // Arni right on top of him: every landing moves the Captain away from Arni, so it may still swing; never onto him.
    for (const a of r.actions) if (a.kind === "ropeSwing") expect(arniInTheWay(0 - a.dx, 0)).toBe(false);
    expect(cannons(r).length).toBeGreaterThanOrEqual(4);
  });

  it("swings in phase 2 too, but not from the crow's nest in phase 3", () => {
    const p2 = finishPhase(B.initial(5, {}));
    expect(p2.phase).toBe(2);
    expect(run(p2, 30000, atPost).actions.some((a) => a.kind === "ropeSwing")).toBe(true);
    const p3 = finishPhase(p2);
    const r3 = run(p3, 30000);
    expect(r3.actions.some((a) => a.kind === "ropeSwing")).toBe(false);
    expect(r3.vxs.every((v) => v === 0)).toBe(true);
  });

  it("climbs to the crow's nest from wherever he is (the perch counts from his home post)", () => {
    let s = finishPhase(B.initial(5, {}));
    // Phase 2 ends with him over on the bow deck.
    s = { ...s, post: "bow", postX: BOW_DX };
    for (let i = 0; i < s.cfg.hitsPerPhase; i++) {
      s = run(s, PLANTAIN.introMs + 100, atPost).s;
      while (s.mode === "swing") s = run(s, 100, atPost).s;
      s = B.hit(s, "reflect").state;
      s = B.hit(s, "whip").state;
    }
    const r = run(s, PLANTAIN.hurtMs + PLANTAIN.warnMs + PLANTAIN.floodMs + 100, sense({ homeDx: -BOW_DX }));
    expect(r.actions.find((a) => a.kind === "perch")).toMatchObject({ dx: NEST_OFFSET.dx - BOW_DX, rise: NEST_OFFSET.rise });
  });
});

describe("rollers and skippers (cannon.ts)", () => {
  const r = CANNON.size / 2;
  it("a roller rolls along the floor at its speed, can't be whipped back, and hurts", () => {
    let b: Ball = rollBall({ x: 500, y: 300 }, -1, 280);
    expect(canReflect(b)).toBe(false);
    expect(ballDangerous(b)).toBe(true);
    const floor = 320;
    for (let i = 0; i < 60; i++) b = stepBall(b, 16, false, floor);
    expect(b.y).toBeCloseTo(floor - r, 5);
    expect(b.vy).toBe(0);
    expect(b.vx).toBe(-280);
    // Over a gap (no floor) it drops.
    const fall = stepBall(stepBall(b, 16, false, null), 16, false, null);
    expect(fall.y).toBeGreaterThan(b.y);
  });
  it("a roller in water sinks like any ball", () => {
    let b: Ball = rollBall({ x: 500, y: 300 }, 1, 280);
    for (let i = 0; i < 120 && !b.sunk; i++) b = stepBall(b, 16, true, null);
    expect(b.sunk).toBe(true);
  });
  it("a skipper bounces off the water's surface a few times without slowing much, then sinks", () => {
    let b: Ball = skipBall({ x: 0, y: 0 }, { x: 200, y: 100 }, 420, 3);
    expect(canReflect(b)).toBe(true);
    const surface = 100;
    let bounces = 0;
    for (let i = 0; i < 400 && !b.sunk; i++) {
      const wet = b.y + r > surface;
      const vyBefore = b.vy;
      b = stepBall(b, 16, wet, null);
      if (vyBefore > 0 && b.vy < 0) bounces++;
    }
    expect(bounces).toBe(3);
    expect(b.sunk).toBe(true);
    // Its hops are low and quick (Arni can jump them or duck under the surface).
    expect(b.x).toBeGreaterThan(400);
  });
  it("a whipped skipper ignores the water like any whipped ball; a plain ball is unchanged", () => {
    const plain = launchBall({ x: 0, y: 0 }, { x: 200, y: 0 }, 400);
    expect(plain.skips).toBeUndefined();
    expect(plain.roll).toBeUndefined();
    const wet = stepBall({ ...skipBall({ x: 0, y: 0 }, { x: 200, y: 100 }, 420, 3), reflected: true, vy: 50 }, 16, true, null);
    expect(wet.vy).toBe(50);
  });
});

describe("the arena (w4-5): his two posts", () => {
  const level = parseLevel(LEVEL_W4_5);
  const arena = findArena(level)!;
  const home = spawnPoint(arena.rex.tx, arena.rex.ty);
  const holeCols = (): number[] => {
    const out: number[] = [];
    for (let tx = arena.gateTx + 1; tx < arena.rightTx; tx++) if (!isSolidTile(level, tx, arena.floorTy + 1)) out.push(tx);
    return out;
  };
  it("both posts stand on solid deck, inside the gate, with room to land off the post and pace", () => {
    for (const post of [BOW_DX, 0]) {
      const x = home.x + post;
      const half = PLANTAIN.size.width / 2 + PLANTAIN.paceRange + PLANTAIN.landSlack;
      const left = Math.floor((x - half) / TILE_SIZE);
      const right = Math.floor((x + half - 1) / TILE_SIZE);
      expect(left).toBeGreaterThan(arena.gateTx);
      expect(right).toBeLessThanOrEqual(arena.rightTx);
      for (let tx = left; tx <= right; tx++) expect(isSolidTile(level, tx, arena.floorTy + 1), `deck at ${tx} (post ${post})`).toBe(true);
    }
  });
  it("the hold lies between the two posts (the swing crosses it)", () => {
    const hold = holeCols();
    expect(hold.length).toBeGreaterThanOrEqual(3);
    expect(Math.min(...hold) * TILE_SIZE).toBeGreaterThan(home.x + BOW_DX);
    expect((Math.max(...hold) + 1) * TILE_SIZE).toBeLessThan(home.x);
  });
});
