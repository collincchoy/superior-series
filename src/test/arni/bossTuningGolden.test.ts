import { describe, it, expect } from "vitest";
import { bossConfig } from "../../lib/arni/boss.js";
import { BANANA_SPLIT, splitWindows, type SplitState } from "../../lib/arni/bananaSplit.js";
import { BOSSES } from "../../lib/arni/bossDef.js";
import { GOAT_KING, goatKingConfig, type KingState } from "../../lib/arni/goatKing.js";
import { PLANTAIN_BOSS, plantainConfig, type PlantainState } from "../../lib/arni/plantain.js";
import { SKY_REX_BOSS, skyRexConfig, type SkyRexState } from "../../lib/arni/skyRex.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";

/**
 * Golden values: every boss tuning number as it was BEFORE BossTuning existed
 * (hard false, today's difficulties), dumped from the old code. Never edit a
 * number here to make a change pass: with `hard: false` they must not move.
 */

const REX_GOLDEN: Record<number, unknown> = {
  1: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 640, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 2, "throwEveryMs": 740, "dizzyMs": 3400}, "2": {"chargeSpeed": 480, "dizzyMs": 3000}, "3": {"summon": 1, "volley": 3, "throwEveryMs": 490, "chargeSpeed": 560, "dizzyMs": 2500}}, "hits": 1, "width": 104, "height": 140},
  2: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 620, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 2, "throwEveryMs": 720, "dizzyMs": 3300}, "2": {"chargeSpeed": 500, "dizzyMs": 2900}, "3": {"summon": 1, "volley": 3, "throwEveryMs": 470, "chargeSpeed": 580, "dizzyMs": 2450}}, "hits": 2, "width": 104, "height": 140},
  3: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 600, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 3, "throwEveryMs": 700, "dizzyMs": 3200}, "2": {"chargeSpeed": 520, "dizzyMs": 2800}, "3": {"summon": 2, "volley": 4, "throwEveryMs": 450, "chargeSpeed": 600, "dizzyMs": 2400}}, "hits": 3, "width": 104, "height": 140},
  4: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 580, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 3, "throwEveryMs": 680, "dizzyMs": 3100}, "2": {"chargeSpeed": 540, "dizzyMs": 2700}, "3": {"summon": 2, "volley": 4, "throwEveryMs": 430, "chargeSpeed": 620, "dizzyMs": 2350}}, "hits": 3, "width": 104, "height": 140},
  5: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 560, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 3, "throwEveryMs": 660, "dizzyMs": 3000}, "2": {"chargeSpeed": 560, "dizzyMs": 2600}, "3": {"summon": 2, "volley": 4, "throwEveryMs": 410, "chargeSpeed": 640, "dizzyMs": 2300}}, "hits": 3, "width": 104, "height": 140},
  6: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 540, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 4, "throwEveryMs": 640, "dizzyMs": 2900}, "2": {"chargeSpeed": 580, "dizzyMs": 2500}, "3": {"summon": 3, "volley": 5, "throwEveryMs": 390, "chargeSpeed": 660, "dizzyMs": 2250}}, "hits": 3, "width": 104, "height": 140},
  7: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 520, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 4, "throwEveryMs": 620, "dizzyMs": 2800}, "2": {"chargeSpeed": 600, "dizzyMs": 2400}, "3": {"summon": 3, "volley": 5, "throwEveryMs": 370, "chargeSpeed": 680, "dizzyMs": 2200}}, "hits": 3, "width": 104, "height": 140},
  8: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 500, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 4, "throwEveryMs": 600, "dizzyMs": 2700}, "2": {"chargeSpeed": 620, "dizzyMs": 2300}, "3": {"summon": 3, "volley": 5, "throwEveryMs": 350, "chargeSpeed": 700, "dizzyMs": 2150}}, "hits": 3, "width": 104, "height": 140},
  9: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 480, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 5, "throwEveryMs": 580, "dizzyMs": 2600}, "2": {"chargeSpeed": 640, "dizzyMs": 2200}, "3": {"summon": 4, "volley": 6, "throwEveryMs": 330, "chargeSpeed": 720, "dizzyMs": 2100}}, "hits": 3, "width": 104, "height": 140},
  10: {"introMs": 1500, "throneTauntMs": 4000, "hurtMs": 1200, "windupMs": 460, "firstThrowMs": 400, "peelSpread": 80, "hopSpeed": 260, "hopVelocity": -700, "chargeMaxMs": 3000, "phases": {"1": {"volley": 5, "throwEveryMs": 560, "dizzyMs": 2500}, "2": {"chargeSpeed": 660, "dizzyMs": 2100}, "3": {"summon": 4, "volley": 6, "throwEveryMs": 310, "chargeSpeed": 740, "dizzyMs": 2050}}, "hits": 3, "width": 104, "height": 140},
};

describe("golden: Rex at difficulty 1-10 (hard false)", () => {
  for (let d = 1; d <= 10; d++) {
    it(`difficulty ${d}`, () => {
      expect(bossConfig(d)).toEqual(REX_GOLDEN[d]);
      expect(bossConfig({ difficulty: d, hard: false })).toEqual(REX_GOLDEN[d]);
    });
  }
  it("out-of-range and fractional input still clamps/rounds as before", () => {
    expect(bossConfig(0)).toEqual(REX_GOLDEN[1]);
    expect(bossConfig(4.4)).toEqual(REX_GOLDEN[4]);
  });
});

describe("golden: Banana Split at difficulty 6", () => {
  it("windows and starting state", () => {
    expect(BANANA_SPLIT.initial(6, {})).toEqual({ mode: "intro", t: 0, facing: -1, round: 0, rounds: 2, speed: 312, pace: 1, win: { dizzyMs: 2400, wobbleMs: 1100, hopMs: 700 }, halves: [] });
    expect(BANANA_SPLIT.initial({ difficulty: 6, hard: false }, {})).toEqual(BANANA_SPLIT.initial(6, {}));
  });
  it("the windows are flat at every difficulty 0-10", () => {
    for (let d = 0; d <= 10; d++) expect(splitWindows({ difficulty: d, hard: false })).toEqual({ dizzyMs: 2400, wobbleMs: 1100, hopMs: 700 });
  });
  it("speed and rounds", () => {
    expect((BANANA_SPLIT.initial(1, {}) as SplitState).speed).toBe(252);
    expect((BANANA_SPLIT.initial(10, {}) as SplitState).speed).toBe(360);
    expect((BANANA_SPLIT.initial(8, {}) as SplitState).rounds).toBe(3);
    expect((BANANA_SPLIT.initial(7, {}) as SplitState).rounds).toBe(2);
  });
});

describe("golden: Captain Plantain at difficulty 7", () => {
  it("config, including the stun and aim windows", () => {
    expect(plantainConfig(7)).toEqual({ "hitsPerPhase": 2, "reloadMs": [1990, 1791, 1791], "volley": [1, 1, 2], "ballSpeed": 452, "depthMax": 3, "depthEveryMs": 2550, "depthSink": 85, aimMs: 800, stunMs: [4200, 4000, 6500] });
    expect(plantainConfig({ difficulty: 7, hard: false })).toEqual(plantainConfig(7));
  });
  it("the windows are flat at every difficulty 1-10", () => {
    for (let d = 1; d <= 10; d++) {
      expect(plantainConfig(d).aimMs).toBe(800);
      expect(plantainConfig(d).stunMs).toEqual([4200, 4000, 6500]);
    }
  });
  it("older difficulties (ball speed, depth bananas) are unchanged", () => {
    expect(plantainConfig(1)).toMatchObject({ hitsPerPhase: 2, reloadMs: [2770, 2493, 2493], ballSpeed: 356, depthMax: 2, depthEveryMs: 3450, depthSink: 55 });
    expect(plantainConfig(10)).toMatchObject({ hitsPerPhase: 3, reloadMs: [1600, 1440, 1440], ballSpeed: 500, depthMax: 4, depthEveryMs: 2100, depthSink: 100 });
  });
});

describe("golden: Sky Rex at difficulty 8", () => {
  it("config", () => {
    expect(skyRexConfig(8)).toEqual({"hitsPerPhase": 3, "pauseMs": 660, "windupMs": 500, "dashWindupMs": 480, "aimMs": 800, "hurtMs": 1200, "chargeSpeed": 620, "dashSpeed": 806, "hopSpeed": 260, "hopVelocity": -700, "jumpMinAirMs": 350, "jumpMaxMs": 1600, "moveMaxMs": 3000, "ballSpeed": 468, "volley": {"1": 0, "2": 1, "3": 2}, "dizzyMs": [2500, 2200, 2200], "pace": {"1": 1, "2": 1, "3": 1.2}});
    expect(skyRexConfig({ difficulty: 8, hard: false })).toEqual(skyRexConfig(8));
  });
  it("volley and pace tables are the same at every difficulty 1-10", () => {
    for (let d = 1; d <= 10; d++) {
      expect(skyRexConfig(d).volley).toEqual({ 1: 0, 2: 1, 3: 2 });
      expect(skyRexConfig(d).pace).toEqual({ 1: 1, 2: 1, 3: 1.2 });
      expect(skyRexConfig(d).dashWindupMs).toBe(480);
    }
  });
});

describe("golden: the Goat King at difficulty 8", () => {
  it("config", () => {
    expect(goatKingConfig(8)).toEqual({ hitsPerPhase: 2, "throneTauntMs": 4000, "riseMs": 1300, "stampMs": 800, "pawMs": 760, "chargeSpeed": 580, "chargeMaxMs": 4500, "dizzyMs": 2400, "dizzyShortMs": 1500, "kneelMs": 3900, "hurtMs": 1200, "hopSpeed": 240, "hopVelocity": -600, "walkSpeed": 180, "screamWindupMs": 860, "screamMs": 700, "herdGapMs": 1600, "breathMs": 3400, "herdSize": 6, "screamPower": 1.6, "screamReachTiles": 16, "resummonMs": 1500, "rage": {"tell": 0.65, "speed": 1.15}});
    expect(goatKingConfig({ difficulty: 8, hard: false })).toEqual(goatKingConfig(8));
  });
  it("two hits a phase at every difficulty 1-10, six in all", () => {
    for (let d = 1; d <= 10; d++) {
      expect(goatKingConfig(d).hitsPerPhase).toBe(2);
      expect(GOAT_KING.maxHits(GOAT_KING.initial(d, {}))).toBe(6);
    }
  });
});

describe("golden: the live levels' boss inputs", () => {
  it("no level asks for hard mode yet", () => {
    for (const l of LEVELS) expect(l.hard ?? false).toBe(false);
  });
  it("boss levels' difficulties", () => {
    const byBoss = LEVELS.filter((l) => l.goal === "boss").map((l) => [l.boss, l.difficulty]);
    expect(byBoss.filter(([b]) => b !== "rex")).toEqual([
      ["bananaSplit", 6],
      ["plantain", 7],
      ["skyRex", 8],
      ["goatKing", 8],
    ]);
  });
  it("instances still build from a bare number or a tuning", () => {
    for (const id of ["rex", "bananaSplit", "goatKing", "plantain", "skyRex"] as const) {
      expect(BOSSES[id](5, {}).maxHits()).toBe(BOSSES[id]({ difficulty: 5, hard: false }, {}).maxHits());
    }
    expect((PLANTAIN_BOSS.initial(7, {}) as PlantainState).cfg).toEqual(plantainConfig(7));
    expect((SKY_REX_BOSS.initial(8, {}) as SkyRexState).cfg).toEqual(skyRexConfig(8));
    expect((GOAT_KING.initial(8, {}) as KingState).cfg).toEqual(goatKingConfig(8));
  });
});
