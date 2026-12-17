import { describe, it, expect } from "vitest";
import { bossConfig } from "../../lib/arni/boss.js";
import { splitWindows, splitSpeed, BANANA_SPLIT, type SplitState } from "../../lib/arni/bananaSplit.js";
import { clampDifficulty, MAX_BOSS_DIFFICULTY, pushOf, rampOf, tuningOf } from "../../lib/arni/bossTuning.js";
import { goatKingConfig } from "../../lib/arni/goatKing.js";
import { plantainConfig } from "../../lib/arni/plantain.js";
import { SKY_REX, skyRexConfig } from "../../lib/arni/skyRex.js";

const NOW = { difficulty: 10, hard: false };
const MAX = { difficulty: 15, hard: true };

describe("bossTuning helpers", () => {
  it("a bare number is a difficulty, not hard", () => {
    expect(tuningOf(6)).toEqual({ difficulty: 6, hard: false });
    expect(tuningOf(MAX)).toBe(MAX);
  });
  it("the cap is 15", () => {
    expect(MAX_BOSS_DIFFICULTY).toBe(15);
    expect(clampDifficulty(99)).toBe(15);
    expect(clampDifficulty(0)).toBe(1);
  });
  it("push is 0 at or below difficulty 10 unless hard; 5 at 15; 3 for hard; 8 for both", () => {
    for (let d = 0; d <= 10; d++) expect(pushOf({ difficulty: d, hard: false })).toBe(0);
    expect(pushOf({ difficulty: 15, hard: false })).toBe(5);
    expect(pushOf({ difficulty: 5, hard: true })).toBe(3);
    expect(pushOf(MAX)).toBe(8);
    expect(pushOf({ difficulty: 99, hard: false })).toBe(5);
  });
  it("ramp is the difficulty up to 10, then half a step per push", () => {
    expect(rampOf({ difficulty: 7, hard: false })).toBe(7);
    expect(rampOf({ difficulty: 15, hard: false })).toBe(12.5);
    expect(rampOf(MAX)).toBe(14);
  });
});

describe("Banana Split at difficulty 15 / hard", () => {
  const easy = splitWindows({ difficulty: 6, hard: false });
  const w = splitWindows(MAX);
  it("every window is shorter but stays fair (>= 600 ms)", () => {
    expect(w.dizzyMs).toBeLessThan(easy.dizzyMs);
    expect(w.wobbleMs).toBeLessThan(easy.wobbleMs);
    expect(w.hopMs).toBeLessThan(easy.hopMs);
    for (const ms of Object.values(w)) expect(ms).toBeGreaterThanOrEqual(600);
  });
  it("formula values", () => {
    expect(w).toEqual({ dizzyMs: 1600, wobbleMs: 800, hopMs: 604 });
    expect(splitWindows({ difficulty: 15, hard: false })).toEqual({ dizzyMs: 1900, wobbleMs: 900, hopMs: 640 });
    expect(splitWindows({ difficulty: 1, hard: true })).toEqual({ dizzyMs: 2100, wobbleMs: 980, hopMs: 664 });
  });
  it("is capped at 15 and has a speed cap", () => {
    expect(splitSpeed({ difficulty: 99, hard: false })).toBe(240 + 12 * 15);
    expect(splitWindows({ difficulty: 99, hard: true })).toEqual(w);
    expect((BANANA_SPLIT.initial(MAX, {}) as SplitState).win).toEqual(w);
  });
});

describe("Captain Plantain at difficulty 15 / hard", () => {
  const base = plantainConfig(7);
  const c = plantainConfig(MAX);
  it("aim and stun windows shrink, within floors", () => {
    expect(c.aimMs).toBeLessThan(base.aimMs);
    expect(c.aimMs).toBeGreaterThanOrEqual(600);
    c.stunMs.forEach((ms, i) => {
      expect(ms).toBeLessThan(base.stunMs[i]);
      expect(ms).toBeGreaterThanOrEqual(2500);
    });
    expect(c).toMatchObject({ aimMs: 600, stunMs: [3000, 2800, 5300] });
  });
  it("balls are faster than at 10 but capped", () => {
    expect(c.ballSpeed).toBeGreaterThan(plantainConfig(NOW).ballSpeed);
    expect(c.ballSpeed).toBeLessThanOrEqual(560);
    expect(c.reloadMs[0]).toBeLessThanOrEqual(plantainConfig(NOW).reloadMs[0]);
    expect(c.reloadMs[0]).toBeGreaterThanOrEqual(1350);
  });
});

describe("the Goat King at difficulty 15 / hard", () => {
  it("needs three hits a phase, up from two", () => {
    expect(goatKingConfig(MAX).hitsPerPhase).toBe(3);
    expect(goatKingConfig({ difficulty: 15, hard: false }).hitsPerPhase).toBe(3);
    expect(goatKingConfig({ difficulty: 8, hard: true }).hitsPerPhase).toBe(3);
    expect(goatKingConfig({ difficulty: 12, hard: false }).hitsPerPhase).toBe(2);
  });
  it("is harder but stays fair", () => {
    const now = goatKingConfig(NOW);
    const c = goatKingConfig(MAX);
    expect(c.chargeSpeed).toBeGreaterThan(now.chargeSpeed);
    expect(c.chargeSpeed).toBeLessThanOrEqual(720);
    expect(c.pawMs).toBeLessThan(now.pawMs);
    expect(c.pawMs).toBeGreaterThanOrEqual(500);
    expect(c.screamWindupMs).toBeGreaterThanOrEqual(600);
    expect(c.dizzyMs).toBeGreaterThanOrEqual(2000);
    expect(c.breathMs).toBeGreaterThanOrEqual(3200);
    expect(c.dizzyShortMs).toBeGreaterThanOrEqual(1500);
    expect(c.kneelMs).toBe(c.dizzyMs + 1500);
    expect(c.herdSize).toBeLessThanOrEqual(6);
  });
});

describe("Sky Rex at difficulty 15 / hard", () => {
  const now = skyRexConfig({ difficulty: 8, hard: false });
  const c = skyRexConfig(MAX);
  it("paces are faster in every phase, capped at 1.4", () => {
    for (const p of [1, 2, 3] as const) expect(c.pace[p]).toBeGreaterThan(now.pace[p]);
    expect(c.pace).toEqual({ 1: 1.08, 2: 1.16, 3: 1.4 });
  });
  it("phase 2 throws a pair; phase 1 stays cannon-free", () => {
    expect(c.volley).toEqual({ 1: 0, 2: 2, 3: 2 });
  });
  it("the dash telegraph is never under 400 ms at pace, and a dash is capped", () => {
    expect(c.dashWindupMs / c.pace[3]).toBeGreaterThanOrEqual(400);
    expect(Math.min(SKY_REX.dashMaxSpeed, c.dashSpeed * c.pace[3])).toBeLessThanOrEqual(900);
  });
  it("dizzy windows stay at least 2 s and the aim at least 600 ms", () => {
    for (const ms of c.dizzyMs) expect(ms).toBeGreaterThanOrEqual(2000);
    expect(c.aimMs).toBeGreaterThanOrEqual(600);
    expect(c.aimMs).toBeLessThan(now.aimMs);
  });
});

describe("Rex at difficulty 15 / hard", () => {
  const now = bossConfig(NOW);
  const c = bossConfig(MAX);
  it("is harder than 10 but within floors and caps", () => {
    expect(c.phases[1].throwEveryMs).toBeLessThan(now.phases[1].throwEveryMs);
    expect(c.phases[2].chargeSpeed).toBeGreaterThan(now.phases[2].chargeSpeed);
    expect(c.phases[3].volley).toBeGreaterThanOrEqual(now.phases[3].volley);
    for (const p of [1, 2, 3] as const) expect(c.phases[p].dizzyMs).toBeGreaterThanOrEqual(2000);
    expect(c.phases[3].summon).toBeLessThanOrEqual(4);
    expect(c.phases[3].chargeSpeed).toBeLessThanOrEqual(800);
    expect(c.phases[3].throwEveryMs).toBeGreaterThanOrEqual(300);
    expect(c.windupMs).toBeGreaterThanOrEqual(420);
  });
  it("never gets easier from one difficulty to the next, 1 to 15", () => {
    let prev = bossConfig(1);
    for (let d = 2; d <= 15; d++) {
      const cur = bossConfig(d);
      expect(cur.phases[1].throwEveryMs).toBeLessThanOrEqual(prev.phases[1].throwEveryMs);
      expect(cur.phases[2].chargeSpeed).toBeGreaterThanOrEqual(prev.phases[2].chargeSpeed);
      for (const p of [1, 2, 3] as const) expect(cur.phases[p].dizzyMs).toBeLessThanOrEqual(prev.phases[p].dizzyMs);
      prev = cur;
    }
  });
  it("hard mode alone is harder than the same difficulty without it", () => {
    expect(bossConfig({ difficulty: 5, hard: true }).phases[2].chargeSpeed).toBeGreaterThan(bossConfig(5).phases[2].chargeSpeed);
  });
});
