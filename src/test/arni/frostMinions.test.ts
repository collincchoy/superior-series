import { describe, it, expect } from "vitest";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";
import { enemyMaxHp, isEnemyKind } from "../../lib/arni/combat.js";
import { AI, initialAi, stepAi, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import { newSnowball, SNOWBALL, snowballLandingDx, snowballRect, stepSnowball, type Snowball } from "../../lib/arni/snowball.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { FROST_TEST_LEVEL } from "../../lib/arni/level/levels/frostTestLevel.js";

const sense = (over: Partial<AiSense> = {}): AiSense => ({
  grounded: true,
  wallAhead: false,
  wallBehind: false,
  groundAhead: true,
  arniDx: 2000,
  arniDy: 0,
  ...over,
});

function run(s0: AiState, sn: AiSense, ms: number): { s: AiState; vx: number; turns: number } {
  let s = s0;
  let vx = 0;
  let turns = 0;
  for (let t = 0; t < ms; t += 16) {
    const out = stepAi(s, sn, 16, () => 0.99);
    s = out.state;
    vx = out.vx;
    turns += out.events.filter((e) => e === "turn").length;
  }
  return { s, vx, turns };
}

describe("World 3 minions in the legend", () => {
  it("F is a Frostling and W is a Snowpeel; both are minions with one heart", () => {
    expect(SPAWN_CHARS.F).toBe("frostling");
    expect(SPAWN_CHARS.W).toBe("snowpeel");
    for (const k of ["frostling", "snowpeel"] as const) {
      expect(isEnemyKind(k)).toBe(true);
      expect(enemyMaxHp(k)).toBe(1);
    }
  });
});

describe("Frostling", () => {
  it("on ice it speeds up into a fast slide", () => {
    const { vx } = run(initialAi("frostling", 1), sense({ onIce: true }), 1500);
    expect(vx).toBeGreaterThan(AI.frostling.walkSpeed * 2);
    expect(vx).toBeLessThanOrEqual(AI.frostling.slideSpeed);
  });

  it("can't stop on ice: slides right off a ledge instead of turning", () => {
    const { turns, vx } = run(initialAi("frostling", 1), sense({ onIce: true, groundAhead: false }), 600);
    expect(turns).toBe(0);
    expect(vx).toBeGreaterThan(0);
  });

  it("bounces back off a wall", () => {
    const sliding = run(initialAi("frostling", 1), sense({ onIce: true }), 1000).s;
    const out = stepAi(sliding, sense({ onIce: true, wallAhead: true }), 16);
    expect(out.events).toContain("turn");
    expect(out.vx).toBeLessThan(0);
  });

  it("off the ice it walks slowly and turns at ledges like a careful minion", () => {
    const walk = run(initialAi("frostling", 1), sense(), 1000);
    expect(Math.abs(walk.vx)).toBeLessThanOrEqual(AI.frostling.walkSpeed + 1e-6);
    expect(run(initialAi("frostling", 1), sense({ groundAhead: false }), 100).turns).toBeGreaterThan(0);
  });

  it("coming off the ice it keeps sliding a little before it slows to a walk", () => {
    const fast = run(initialAi("frostling", 1), sense({ onIce: true }), 1500).s;
    const first = stepAi(fast, sense(), 16).vx;
    expect(first).toBeGreaterThan(AI.frostling.walkSpeed);
    expect(run(fast, sense(), 1500).vx).toBeLessThanOrEqual(AI.frostling.walkSpeed + 1e-6);
  });
});

describe("Snowpeel", () => {
  it("sleeps until Arni comes near, then lobs a snowball at him on its own rhythm", () => {
    let s = initialAi("snowpeel", -1);
    expect(s.mode).toBe("sleep");
    let throws = 0;
    for (let t = 0; t < 6000; t += 16) {
      const out = stepAi(s, sense({ arniDx: -200, arniDy: 0 }), 16);
      s = out.state;
      if (out.throwAt) throws++;
    }
    expect(throws).toBeGreaterThanOrEqual(2);
    expect(AI.snowpeel.throwEveryMs).toBeGreaterThan(AI.spotter.throwEveryMs);
  });
});

describe("snowballs", () => {
  const roll = (b: Snowball, ms: number, wall = false): Snowball => {
    let s = b;
    for (let t = 0; t < ms; t += 16) s = stepSnowball(s, 16, { grounded: true, wallAhead: wall });
    return s;
  };

  it("fly until they land, then roll on the way they were thrown", () => {
    const b = newSnowball(1);
    const air = stepSnowball(b, 16, { grounded: false, wallAhead: false });
    expect(air.rolling).toBe(false);
    const landed = roll(b, 300);
    expect(landed.rolling).toBe(true);
    expect(landed.vx).toBeGreaterThan(0);
    expect(roll(newSnowball(-1), 300).vx).toBeLessThan(0);
  });

  it("grow as they roll, up to a limit", () => {
    const small = roll(newSnowball(1), 200);
    const big = roll(newSnowball(1), 1500);
    expect(big.radius).toBeGreaterThan(small.radius);
    expect(roll(newSnowball(1), 20000).radius).toBeLessThanOrEqual(SNOWBALL.maxRadius);
    expect(snowballRect(big, 0, 0).right - snowballRect(big, 0, 0).left).toBeGreaterThan(
      snowballRect(small, 0, 0).right - snowballRect(small, 0, 0).left,
    );
  });

  it("burst on a wall, or after a while", () => {
    expect(roll(roll(newSnowball(1), 300), 16, true).burst).toBe(true);
    expect(roll(newSnowball(1), SNOWBALL.lifeMs + 100).burst).toBe(true);
    expect(roll(newSnowball(1), 1000).burst).toBe(false);
  });

  it("are aimed to land short of Arni, so they roll the rest of the way at him", () => {
    expect(snowballLandingDx(600)).toBe(600 - SNOWBALL.landShortPx);
    expect(snowballLandingDx(-600)).toBe(-600 + SNOWBALL.landShortPx);
    // Close up, it lands halfway rather than behind the Snowpeel.
    expect(snowballLandingDx(100)).toBe(50);
    expect(snowballLandingDx(-100)).toBe(-50);
  });

  it("sit on the ground: the hurt box's bottom is the ball's feet", () => {
    const r = snowballRect(roll(newSnowball(1), 800), 100, 300);
    expect(r.bottom).toBe(300);
    expect((r.left + r.right) / 2).toBe(100);
  });
});

describe("the frost sandbox", () => {
  it("has both new minions on and near ice, all within reach", () => {
    const l = parseLevel(FROST_TEST_LEVEL);
    const kinds = l.spawns.map((s) => s.kind);
    expect(kinds).toContain("frostling");
    expect(kinds).toContain("snowpeel");
    expect(unreachableThings(l, jumpReach())).toEqual([]);
  });
});
