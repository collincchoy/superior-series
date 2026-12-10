import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_CHARS, TILE_PROPS } from "../../lib/arni/level/legend.js";
import { exposedFaces, isSolidTile } from "../../lib/arni/level/collision.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { gustStarted, gustStrength, gustWarning, streakAlpha, streakCount, WIND, windAt, windZones } from "../../lib/arni/wind.js";
import { stepPlayer, initialPlayer, type PlayerEnv } from "../../lib/arni/player.js";
import { emptyInput } from "../../lib/arni/input.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { WIND_TEST_LEVEL } from "../../lib/arni/level/levels/windTestLevel.js";

const key = (tx: number, ty: number) => `${tx},${ty}`;

describe("wind tiles", () => {
  it("> blows right, < blows left, ' blows up", () => {
    expect(TILE_PROPS[TILE_CHARS[">"]].wind).toBe("right");
    expect(TILE_PROPS[TILE_CHARS["<"]].wind).toBe("left");
    expect(TILE_PROPS[TILE_CHARS["'"]].wind).toBe("up");
    expect(TILE_PROPS.ground.wind).toBeNull();
  });

  it("is just air: not solid, not something to stand on, harmless, covers no faces", () => {
    for (const k of ["windRight", "windLeft", "windUp"] as const) {
      expect(TILE_PROPS[k]).toMatchObject({ solid: false, oneWay: false, standable: false, hazard: false });
    }
    const l = parseLevel(["P>>.", "####"]);
    expect(isSolidTile(l, 1, 0)).toBe(false);
    expect(exposedFaces(l, 1, 1).up).toBe(true);
  });
});

describe("windAt", () => {
  const l = parseLevel(["P..>>..''", "#########"]);
  const at = (col: number) => ({ left: col * T + 10, right: col * T + 54, top: T - 78, bottom: T });

  it("is the push where Arni's middle is", () => {
    expect(windAt(l, at(3))).toEqual({ x: 1, y: 0 });
    expect(windAt(l, at(7))).toEqual({ x: 0, y: -1 });
    expect(windAt(l, at(1))).toBeNull();
  });
});

describe("gusts", () => {
  it("blow for a while, then stop for a while, all zones together", () => {
    expect(gustStrength(WIND.onMs / 2)).toBe(1);
    expect(gustStrength(WIND.onMs + WIND.offMs / 2)).toBe(0);
    expect(gustStrength(WIND.onMs + WIND.offMs + WIND.onMs / 2)).toBe(1);
  });

  it("ease in and out instead of snapping", () => {
    const s = gustStrength(WIND.rampMs / 2);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
    expect(gustStrength(WIND.onMs - WIND.rampMs / 2)).toBeLessThan(1);
  });

  it("warn just before the next gust, not during it or early in the lull", () => {
    expect(gustWarning(WIND.onMs + WIND.offMs - 10)).toBe(true);
    expect(gustWarning(WIND.onMs + 10)).toBe(false);
    expect(gustWarning(WIND.onMs / 2)).toBe(false);
  });

  it("an updraft gust lifts Arni far enough to clear any updraft in a level", () => {
    expect((WIND.onMs / 1000) * TUNING.windMaxRise * 0.7).toBeGreaterThan(WIND.maxUpdraftTiles * T);
  });
});

describe("windZones", () => {
  it("groups touching cells that blow the same way", () => {
    const l = parseLevel(["P>>.<", ".>>.<", "#####"]);
    const zones = windZones(l);
    expect(zones).toHaveLength(2);
    const right = zones.filter((z) => z.dir === "right")[0];
    expect(right).toMatchObject({ left: T, right: 3 * T, top: 0, bottom: 2 * T });
  });
});

describe("Arni in the wind", () => {
  const env = (wind?: { x: number; y: number }): PlayerEnv => ({ grounded: true, canStand: true, vx: 0, vy: 0, wind });
  const run = (e: PlayerEnv, right: boolean, ms: number) => {
    let s = initialPlayer();
    for (let t = 0; t < ms; t += 16) s = stepPlayer(s, { ...emptyInput(), right }, { ...e, vx: s.vx, vy: s.vy, grounded: e.grounded && s.vy >= 0 }, 16).state;
    return s;
  };

  it("standing still, a side wind pushes him along", () => {
    expect(run(env({ x: 1, y: 0 }), false, 800).vx).toBeGreaterThan(100);
  });

  it("walking into it is slow but still possible; walking with it is fast", () => {
    const calm = run(env(), true, 800).vx;
    const against = run(env({ x: -1, y: 0 }), true, 800).vx;
    const along = run(env({ x: 1, y: 0 }), true, 800).vx;
    expect(against).toBeGreaterThan(50);
    expect(against).toBeLessThan(calm);
    expect(along).toBeGreaterThan(calm);
  });

  it("an updraft lifts him off the ground, up to a top speed", () => {
    const s = run({ ...env({ x: 0, y: -1 }), grounded: false }, false, 1000);
    expect(s.vy).toBeLessThan(0);
    expect(s.vy).toBeGreaterThanOrEqual(-TUNING.windMaxRise);
    const fromGround = stepPlayer(initialPlayer(), emptyInput(), env({ x: 0, y: -1 }), 16).state;
    expect(fromGround.vy).toBeLessThan(0);
    expect(fromGround.grounded).toBe(false);
  });

  it("a gust that has died down (strength 0) does nothing", () => {
    expect(run(env({ x: 0, y: 0 }), false, 500).vx).toBe(0);
  });
});

describe("reachability with wind (tested against a steady push)", () => {
  const reach = jumpReach();

  it("an updraft carries Arni up to a ledge he can't jump to", () => {
    const shaft = parseLevel([
      "#.....",
      "#..E..",
      "#.####",
      "#'....",
      "#'....",
      "#'....",
      "#'....",
      "#'....",
      "#'..P.",
      "######",
    ]);
    expect(unreachableThings(shaft, reach)).toEqual([]);
    const still = parseLevel([
      "#.....",
      "#..E..",
      "#.####",
      "#.....",
      "#.....",
      "#.....",
      "#.....",
      "#.....",
      "#...P.",
      "######",
    ]);
    expect(unreachableThings(still, reach).length).toBeGreaterThan(0);
  });

  it("a tailwind stretches a jump; a headwind shortens it", () => {
    const gap = reach.across + 1; // one too many to jump in still air
    const row = (fill: string) => `P${".".repeat(1)}${fill.repeat(gap)}.E`;
    const floor = `##${".".repeat(gap)}##`;
    const level = (fill: string) => parseLevel([".".repeat(gap + 4), row(fill), floor]);
    const nest = (l: ReturnType<typeof level>) => reachableCells(l, reach).has(key(gap + 3, 1));
    expect(nest(level("."))).toBe(false);
    expect(nest(level(">"))).toBe(true);
    // A headwind across a gap he could otherwise just make.
    const ok = reach.across;
    const short = (fill: string) =>
      parseLevel([".".repeat(ok + 3), `E.${fill.repeat(ok - 1)}.P`, `##${".".repeat(ok - 1)}##`]);
    expect(reachableCells(short("."), reach).has(key(0, 1))).toBe(true);
    expect(reachableCells(short(">"), reach).has(key(0, 1))).toBe(false);
  });

  it("the wind sandbox is fully reachable", () => {
    const l = parseLevel(WIND_TEST_LEVEL);
    expect(unreachableThings(l, reach)).toEqual([]);
    expect(windZones(l).map((z) => z.dir).sort()).toEqual(expect.arrayContaining(["left", "right", "up"]));
    for (const z of windZones(l)) if (z.dir === "up") expect((z.bottom - z.top) / T).toBeLessThanOrEqual(WIND.maxUpdraftTiles);
  });
});

describe("seeing the wind", () => {
  const cycle = WIND.onMs + WIND.offMs;

  it("a gust is bold: streaks nearly solid at full strength", () => {
    expect(streakAlpha(WIND.onMs / 2)).toBeGreaterThanOrEqual(0.9);
  });

  it("in the lull the zone still shows, faintly", () => {
    const lull = streakAlpha(WIND.onMs + 200);
    expect(lull).toBeGreaterThanOrEqual(0.2);
    expect(lull).toBeLessThan(0.4);
  });

  it("the warning before a gust flashes clearly brighter than the lull", () => {
    let peak = 0;
    for (let ms = cycle - WIND.warnMs; ms < cycle; ms += 10) peak = Math.max(peak, streakAlpha(ms));
    expect(peak).toBeGreaterThanOrEqual(0.55);
  });

  it("plenty of streaks: a small updraft has several, a big zone more, within a limit", () => {
    const zone = (wTiles: number, hTiles: number) => ({ dir: "up" as const, left: 0, top: 0, right: wTiles * T, bottom: hTiles * T });
    expect(streakCount(zone(1, 6))).toBeGreaterThanOrEqual(4);
    expect(streakCount(zone(6, 6))).toBeGreaterThan(streakCount(zone(1, 6)));
    expect(streakCount(zone(40, 10))).toBeLessThanOrEqual(16);
  });

  it("each gust starts once (for its whoosh), not every frame", () => {
    let starts = 0;
    for (let ms = 16; ms < cycle * 3 + 16; ms += 16) if (gustStarted(ms - 16, ms)) starts++;
    expect(starts).toBe(3);
    expect(gustStarted(100, 116)).toBe(false);
  });
});

describe("steady updrafts (a chase's chimney)", () => {
  it("an updraft never lets up when steady; every other wind still follows the gust", async () => {
    const { pushStrength } = await import("../../lib/arni/wind.js");
    expect(pushStrength("up", 0, true)).toBe(1);
    expect(pushStrength("up", 0, false)).toBe(0);
    expect(pushStrength("up", 0.4, false)).toBe(0.4);
    expect(pushStrength("right", 0, true)).toBe(0);
    expect(pushStrength("left", 0.7, true)).toBe(0.7);
  });
});
