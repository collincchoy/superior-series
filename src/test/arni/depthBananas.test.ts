import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEPTH, canDropDepth, depthBananaRect, spawnDepthBanana, stepDepthBanana, type DepthBanana } from "../../lib/arni/depthBananas.js";
import { PLANTAIN, PLANTAIN_BOSS, plantainConfig } from "../../lib/arni/plantain.js";
import { PLANTAIN_ART, plantainAssetList } from "../../lib/arni/plantainArt.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { goatified } from "../../lib/arni/assets.js";
import { overlaps, type Rect } from "../../lib/arni/combat.js";
import { SWIM } from "../../lib/arni/tuning.js";
import type { BossSense } from "../../lib/arni/bossDef.js";

const SURFACE = 544;
const ARENA = { left: 1280, right: 2300 };
const arniAt = (x: number, bottom: number): Rect => ({ left: x - 15, right: x + 15, top: bottom - 48, bottom });
const spawn = (arni: Rect, sink = 60, rand = () => 0.5) => spawnDepthBanana({ surfaceY: SURFACE, arni, arenaLeft: ARENA.left, arenaRight: ARENA.right, sink, rand });

describe("depth bananas: motion", () => {
  it("drifts slowly downward and sways sideways, never faster than its sink speed down", () => {
    let b = spawn(arniAt(1700, 700), 60)!;
    const y0 = b.y;
    let maxVy = 0;
    for (let i = 0; i < 120; i++) {
      const n = stepDepthBanana(b, 16);
      maxVy = Math.max(maxVy, (n.y - b.y) / 0.016);
      b = n;
    }
    expect(b.y).toBeGreaterThan(y0 + 60);
    expect(maxVy).toBeLessThanOrEqual(60 + 0.01);
    expect(Math.abs(b.x - b.x0)).toBeLessThanOrEqual(DEPTH.swayAmp + 0.01);
  });
});

describe("depth bananas: spawning", () => {
  it("starts just under the surface, above Arni, inside the arena", () => {
    const b = spawn(arniAt(1700, 700))!;
    expect(b).not.toBeNull();
    expect(b.y).toBeGreaterThan(SURFACE);
    expect(b.y).toBeLessThan(700 - 48);
    expect(Math.abs(b.x - 1700)).toBeLessThanOrEqual(DEPTH.jitterPx + 1);
    const edge = spawn(arniAt(ARENA.left + 2, 700), 60, () => 0)!;
    expect(edge.x).toBeGreaterThanOrEqual(ARENA.left + DEPTH.size / 2);
  });
  it("never drops one on top of Arni: with no room above him it comes in beside him; none out of the water", () => {
    expect(spawn(arniAt(1700, SURFACE - 20))).toBeNull(); // out of the water (hopping)
    for (const r of [0, 0.5, 0.99]) {
      const near = spawn(arniAt(1700, SURFACE + 60), 60, () => r)!; // paddling at the surface
      expect(near).not.toBeNull();
      expect(overlaps(arniAt(1700, SURFACE + 60), depthBananaRect(near))).toBe(false);
      expect(Math.abs(near.x - 1700)).toBeGreaterThanOrEqual(DEPTH.size / 2 + 15 + 20);
    }
    // with room, it comes straight down over him with time to see it
    const b = spawn(arniAt(1700, SURFACE + 48 + 200))!;
    expect(arniAt(1700, SURFACE + 248).top - depthBananaRect(b).bottom).toBeGreaterThanOrEqual(DEPTH.minWarnGapPx);
    expect(Math.abs(b.x - 1700)).toBeLessThanOrEqual(DEPTH.jitterPx + 1);
  });
  it("is capped: no more than the config's count at once", () => {
    expect(canDropDepth(0, 2)).toBe(true);
    expect(canDropDepth(1, 2)).toBe(true);
    expect(canDropDepth(2, 2)).toBe(false);
    expect(canDropDepth(5, 2)).toBe(false);
  });
});

describe("depth bananas are dodgeable (and the doggy-paddle can win with them around)", () => {
  /** Arni treading water (or swimming sideways) under one: the gap closes at its sink speed. */
  it("there's time to sidestep clear of it by the doggy-paddle alone", () => {
    for (const d of [1, 5, 10]) {
      const sink = plantainConfig(d).depthSink;
      const warnMs = (DEPTH.minWarnGapPx / sink) * 1000;
      const clearPx = DEPTH.size / 2 + 15 + DEPTH.swayAmp; // half the ball, half of Arni, and its sway
      // paddleSpeed is 170 px/s, but it must also reverse: allow the accel to get there
      const needMs = (clearPx / SWIM.paddleSpeed) * 1000 + (SWIM.paddleSpeed / SWIM.paddleAccel) * 1000;
      expect(warnMs, `difficulty ${d}`).toBeGreaterThan(needMs);
    }
  });
  it("a simulated paddle sidestep avoids a banana dropped right over him", () => {
    let b: DepthBanana = spawn(arniAt(1700, 800), 60 + 4 * 10)!;
    let x = 1700;
    let vx = 0;
    let hit = false;
    for (let i = 0; i < 400; i++) {
      vx = Math.min(SWIM.paddleSpeed, vx + SWIM.paddleAccel * 0.016); // dodges right at once
      x += vx * 0.016;
      b = stepDepthBanana(b, 16);
      if (overlaps(arniAt(x, 800), depthBananaRect(b))) hit = true;
    }
    expect(hit).toBe(false);
  });
});

describe("the Captain drops them only in phase 3, on a timer scaled by difficulty", () => {
  const sense: BossSense = { arniDx: -300, arniDy: 0, wallAhead: false, grounded: true };
  const count = (s0: ReturnType<typeof PLANTAIN_BOSS.initial>, ms: number) => {
    let s = s0;
    let n = 0;
    for (let t = 0; t < ms; t += 16) {
      const o = PLANTAIN_BOSS.step(s, sense, 16);
      s = o.state;
      n += o.actions.filter((a) => a.kind === "depthBanana").length;
    }
    return n;
  };
  it("none in phases 1 and 2", () => {
    const s = PLANTAIN_BOSS.initial(5, {});
    expect(count(s, 20000)).toBe(0);
    expect(count({ ...s, phase: 2 }, 20000)).toBe(0);
  });
  it("some in phase 3, more (and faster, and more at once) when hard", () => {
    const base = PLANTAIN_BOSS.initial(5, {});
    const s3 = { ...base, phase: 3 as const, mode: "reload" as const };
    expect(count(s3, 20000)).toBeGreaterThan(2);
    const easy = plantainConfig(1);
    const hard = plantainConfig(10);
    expect(hard.depthEveryMs).toBeLessThan(easy.depthEveryMs);
    expect(hard.depthSink).toBeGreaterThan(easy.depthSink);
    expect(hard.depthMax).toBeGreaterThanOrEqual(easy.depthMax);
    expect(easy.depthMax).toBeGreaterThanOrEqual(1);
    expect(hard.depthMax).toBeLessThanOrEqual(4);
    expect(count({ ...s3, cfg: hard }, 20000)).toBeGreaterThan(count({ ...s3, cfg: easy }, 20000));
    // slow: a sunk-in-water banana still takes over a second to cross a tile
    expect(hard.depthSink).toBeLessThan(120);
    expect(PLANTAIN.warnMs).toBeGreaterThan(0);
  });
});

describe("depth banana art", () => {
  it("has a texture, a file, and a goat twin", () => {
    const a = plantainAssetList().find((x) => x.key === PLANTAIN_ART.depthBanana)!;
    expect(a).toBeDefined();
    expect(existsSync(join(__dirname, "../../../public/arni/assets", a.file))).toBe(true);
    expect(goatified(PLANTAIN_ART.depthBanana, true)).not.toBe(PLANTAIN_ART.depthBanana);
    expect(GOAT_SKINS[PLANTAIN_ART.depthBanana]).toBeDefined();
    const src = readFileSync(join(__dirname, "../../../public/arni/assets", a.file), "utf8");
    expect(src).toContain(`width="${a.width}"`);
  });
});
