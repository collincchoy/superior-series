import { describe, it, expect } from "vitest";
import { BAA, BAA_RATE, CAVE_ECHO, baaWord, canHearBaa, nextBaaMs, stepBaa, stepCaveEcho } from "../../lib/arni/goatBaas.js";
import { GOAT_KINDS } from "../../lib/arni/goats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";

describe("goats baa on their own", () => {
  it("has a goat baa sound", () => {
    expect(SFX.goatBaa).toBeDefined();
    expect(SFX.goatBaa.ms).toBeGreaterThanOrEqual(250);
  });

  it("waits a random few seconds between baas", () => {
    expect(nextBaaMs(0)).toBe(BAA.minGapMs);
    expect(nextBaaMs(0.999)).toBeLessThanOrEqual(BAA.maxGapMs);
    expect(nextBaaMs(0.5)).toBeGreaterThan(BAA.minGapMs);
    expect(BAA.maxGapMs).toBeLessThanOrEqual(7000);
  });

  it("gives every goat its own voice: rams deep, kids high", () => {
    for (const k of GOAT_KINDS) expect(BAA_RATE[k]).toBeGreaterThan(0);
    expect(BAA_RATE.billyRam).toBeLessThan(BAA_RATE.fainter);
    expect(BAA_RATE.kid).toBeGreaterThan(BAA_RATE.screamer);
  });

  it("says something goaty", () => {
    for (const k of GOAT_KINDS) for (const r of [0, 0.4, 0.99]) expect(baaWord(k, r)).toMatch(/a{2,}|e{1,}h/i);
  });

  it("is heard only near Arni (about a screen away)", () => {
    expect(canHearBaa(3 * T, 0)).toBe(true);
    expect(canHearBaa(-BAA.hearPx + 1, 0)).toBe(true);
    expect(canHearBaa(BAA.hearPx + 1, 0)).toBe(false);
    expect(canHearBaa(0, BAA.hearPx + 1)).toBe(false);
  });

  it("counts down, and baas when its time is up", () => {
    expect(stepBaa(1000, 400, true, true)).toEqual({ ms: 600, baa: false });
    expect(stepBaa(300, 400, true, true).baa).toBe(true);
  });

  it("holds its baa while out of earshot, or while another goat has just baaed", () => {
    expect(stepBaa(100, 400, false, true)).toEqual({ ms: 0, baa: false });
    expect(stepBaa(100, 400, true, false)).toEqual({ ms: 0, baa: false });
    expect(stepBaa(0, 16, true, true).baa).toBe(true);
  });
});

describe("the secret cave echoes with bleats", () => {
  it("bleats every so often while Arni is in earshot, even from the nest", () => {
    expect(CAVE_ECHO.hearPx).toBeGreaterThanOrEqual(28 * T);
    let ms = 0;
    let echoes = 0;
    for (let t = 0; t < CAVE_ECHO.everyMs * 3 + 10; t += 16) {
      const r = stepCaveEcho(ms, 16, 10 * T);
      ms = r.ms;
      if (r.echo) echoes++;
    }
    expect(echoes).toBe(3);
  });

  it("is silent beyond earshot", () => {
    expect(stepCaveEcho(CAVE_ECHO.everyMs, 16, CAVE_ECHO.hearPx + 1).echo).toBe(false);
  });
});
