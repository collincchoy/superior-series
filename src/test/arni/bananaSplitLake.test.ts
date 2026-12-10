import { describe, it, expect } from "vitest";
import { BANANA_SPLIT, SPLIT, type SplitState } from "../../lib/arni/bananaSplit.js";
import type { BossSense } from "../../lib/arni/bossDef.js";
import { FREEZE } from "../../lib/arni/iceBreath.js";
import { crashIcicleColumns, iceOpenings, lakeRound } from "../../lib/arni/lakeRound.js";
import { ICICLE, newIcicle, stepIcicle, type Icicle } from "../../lib/arni/icicles.js";
import { findArena } from "../../lib/arni/arena.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { levelBudgetProblems } from "../../lib/arni/level/budget.js";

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
const dizzy = (s: SplitState) => run(run(s, SPLIT.introMs + 50).s, 32, sense({ wallAhead: true })).s;
/** Split, then wait until both halves have landed (open to a hit). */
function splitAndLand(s: SplitState): SplitState {
  let x = B.hit(dizzy(s)).state;
  for (let i = 0; i < 400 && !B.parts(x).every((p) => p.vulnerable); i++) x = B.step(x, sense({ arniDx: 0 }), 16).state;
  return x;
}
/** Split, and step until the first half is in the air (hopping). */
function hopping(s: SplitState): SplitState {
  let x = B.hit(dizzy(s)).state;
  x = B.step(x, sense({ arniDx: 0 }), 16).state;
  return x;
}

describe("a frozen half (ice breath)", () => {
  const frozen = () => B.freezePart!(splitAndLand(B.initial(6, {})), 0).state;

  it("freezes a half that is wobbling where it landed", () => {
    const s = splitAndLand(B.initial(6, {}));
    const out = B.freezePart!(s, 0);
    expect(out.result).toBe("frozen");
    const [a, b] = B.parts(out.state);
    expect(a.frozen).toBe(true);
    expect(b.frozen).toBeFalsy();
  });

  it("won't freeze a half that is hopping, a half already frozen, a knocked-down half or the whole banana", () => {
    expect(B.freezePart!(hopping(B.initial(6, {})), 0).result).toBe("immune");
    expect(B.freezePart!(frozen(), 0).result).toBe("immune");
    const down = B.hitPart(splitAndLand(B.initial(6, {})), 0).state;
    expect(B.freezePart!(down, 0).result).toBe("immune");
    expect(B.freezePart!(B.initial(6, {}), 0).result).toBe("immune");
    expect(B.freezePart!(dizzy(B.initial(6, {})), 0).result).toBe("immune");
  });

  it("is a harmless step that stays put, open to a hit, until it thaws", () => {
    let s = frozen();
    const at = B.parts(s)[0];
    s = run(s, FREEZE.ms - 400, sense({ arniDx: 300 })).s;
    const p = B.parts(s)[0];
    expect(p.frozen).toBe(true);
    expect(p.harmless).toBe(true);
    expect(p.vulnerable).toBe(true);
    expect({ dx: p.dx, dy: p.dy }).toEqual({ dx: at.dx, dy: at.dy });
  });

  it("thaws after the freeze time and goes back to wobbling, then hops again", () => {
    const { s, events } = run(frozen(), FREEZE.ms + 100, sense({ arniDx: 0 }));
    expect(events).toContain("thaw");
    expect(B.parts(s)[0].frozen).toBeFalsy();
    const later = run(s, SPLIT.wobbleMs + 200, sense({ arniDx: 0 })).s;
    expect(B.mode(later)).toBe("split");
  });

  it("a longer freeze (the plesiosaur buddy) lasts longer", () => {
    const long = B.freezePart!(splitAndLand(B.initial(6, {})), 0, FREEZE.ms * 2).state;
    expect(B.parts(run(long, FREEZE.ms + 400).s)[0].frozen).toBe(true);
    expect(B.parts(run(long, FREEZE.ms * 2 + 100).s)[0].frozen).toBeFalsy();
  });

  it("takes a hit like a stomp: it goes down, counts toward the round, and both down rejoins", () => {
    let s = frozen();
    const before = B.hitsLeft(s);
    const hit = B.hitPart(s, 0);
    expect(hit.result).toBe("hit");
    s = hit.state;
    expect(B.parts(s)[0].down).toBe(true);
    expect(B.parts(s)[0].frozen).toBeFalsy();
    expect(B.hitsLeft(s)).toBe(before - 1);
    s = B.hitPart(s, 1).state;
    expect(B.mode(s)).toBe("rejoin");
  });

  it("freezing both halves at once is allowed, and the fight can't stall (they thaw)", () => {
    let s = B.freezePart!(frozen(), 1).state;
    expect(B.parts(s).every((p) => p.frozen)).toBe(true);
    s = run(s, FREEZE.ms + 100, sense({ arniDx: 0 })).s;
    expect(B.parts(s).some((p) => p.frozen)).toBe(false);
  });
});

describe("the lake by round", () => {
  it("round 1 is today's: nothing opens, no icicles", () => {
    expect(lakeRound(0, 6)).toEqual({ openIce: false, icicles: 0, warnMs: 0 });
    expect(lakeRound(0, { difficulty: 15, hard: true })).toEqual({ openIce: false, icicles: 0, warnMs: 0 });
  });

  it("round 2 opens thin ice and drops icicles from his wall crashes; round 3 drops more", () => {
    const r2 = lakeRound(1, 6);
    expect(r2.openIce).toBe(true);
    expect(r2.icicles).toBe(2);
    expect(r2.warnMs).toBeGreaterThanOrEqual(600);
    expect(lakeRound(2, 6).icicles).toBe(3);
  });

  it("hard mode and past-10 difficulty add an icicle and shorten the warning, never below a floor", () => {
    expect(lakeRound(1, { difficulty: 6, hard: true }).icicles).toBe(3);
    expect(lakeRound(1, { difficulty: 6, hard: true }).warnMs).toBeLessThan(lakeRound(1, 6).warnMs);
    expect(lakeRound(2, { difficulty: 15, hard: true }).warnMs).toBeGreaterThanOrEqual(450);
    expect(lakeRound(1, { difficulty: 10, hard: false })).toEqual(lakeRound(1, 6));
  });

  it("opens the middle of each inner stretch of solid ice, and leaves the stretches at the walls", () => {
    const floor = ["ice", "ice", "ice", "ice", "ice", "ice", "thinIce", "thinIce", "thinIce", "thinIce", "ice", "ice", "ice", "ice", "ice", "ice", "ice", "thinIce", "thinIce", "thinIce", "thinIce", "ice", "ice", "ice", "ice", "ice", "ice"] as const;
    const open = iceOpenings(floor);
    expect(open).toEqual([12, 13, 14]);
    for (const i of open) expect(floor[i]).toBe("ice");
  });

  it("never opens a short stretch, so there is always somewhere solid to stand", () => {
    expect(iceOpenings(["ice", "ice", "thinIce", "ice", "ice", "ice", "thinIce", "ice"])).toEqual([]);
    expect(iceOpenings(["ice", "ice", "ice", "ice", "ice", "ice", "ice"])).toEqual([]);
  });

  it("drops icicles 2, 5, 8… tiles in from the wall he crashed into", () => {
    expect(crashIcicleColumns(87, 113, -1, 2)).toEqual([89, 92]);
    expect(crashIcicleColumns(87, 113, 1, 3)).toEqual([111, 108, 105]);
    expect(crashIcicleColumns(87, 113, -1, 0)).toEqual([]);
    for (const c of crashIcicleColumns(0, 6, -1, 9)) expect(c).toBeLessThanOrEqual(6);
  });
});

describe("a crash icicle falls on a longer warning than a hanging one", () => {
  it("takes the warning time it is given, and the usual one when none is", () => {
    const hang = (warn?: number) => {
      let ic: Icicle = { ...newIcicle(3, 0), phase: "shaking" };
      let t = 0;
      while (ic.phase === "shaking") {
        ic = stepIcicle(ic, 16, false, 1000, warn);
        t += 16;
      }
      return t;
    };
    expect(hang()).toBeGreaterThanOrEqual(ICICLE.shakeMs);
    expect(hang()).toBeLessThan(ICICLE.shakeMs + 20);
    expect(hang(900)).toBeGreaterThanOrEqual(900);
    expect(hang(900)).toBeLessThan(920);
  });
});

describe("w3-5, Banana Split's lake (Milestone 7.6 D2)", () => {
  const def = levelById("w3-5")!;
  const level = parseLevel(def.rows);
  const arena = findArena(level)!;

  it("has an ice breath amber inside the arena, above the banana's head, that Arni can bonk from below", () => {
    const spots = Object.keys(level.amberContents)
      .filter((k) => level.amberContents[k] === "iceBreath")
      .map((k) => ({ tx: Number(k.split(",")[0]), ty: Number(k.split(",")[1]) }));
    expect(spots).toHaveLength(1);
    const { tx, ty } = spots[0];
    expect(tx).toBeGreaterThan(arena.leftTx + 1);
    expect(tx).toBeLessThanOrEqual(arena.rightTx);
    // the banana (and a half) slides under it, not into it
    const clearance = (arena.floorTy + 1) * TILE_SIZE - (ty + 1) * TILE_SIZE;
    expect(clearance).toBeGreaterThanOrEqual(184);
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });

  it("has no fire amber (the B3 rule: not beside a level-long SPECIAL)", () => {
    expect(def.rows.join("")).not.toContain("f");
  });

  it("opening the lake leaves it playable: each solid stretch at the walls stays", () => {
    const floor = level.tiles[arena.floorTy + 1].slice(arena.leftTx, arena.rightTx + 1);
    const open = iceOpenings(floor);
    expect(open.length).toBeGreaterThan(0);
    const after = floor.map((k, i) => (open.indexOf(i) >= 0 ? "thinIce" : k));
    expect(after[0]).toBe("ice");
    expect(after[after.length - 1]).toBe("ice");
    // no run of thin ice wider than Arni can cross in one go
    expect(after.join(",").split("ice").every((r) => (r.match(/thinIce/g) ?? []).length <= 5)).toBe(true);
  });

  it("its run-up meets the density budget and w3-5 is off the KNOWN list", () => {
    expect(levelBudgetProblems(def, level)).toEqual([]);
  });
});
