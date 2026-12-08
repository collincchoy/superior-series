import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEPTH, DEPTH_CLEAR, canDropDepth, depthBananaRect, depthDodgeable, spawnDepthBanana, stepDepthBanana, type DepthBanana } from "../../lib/arni/depthBananas.js";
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
  it("starts at the surface (never inside the water above Arni), inside the arena, and is capped", () => {
    const b = spawn(arniAt(1700, 700))!;
    expect(b).not.toBeNull();
    expect(b.y).toBeLessThan(SURFACE + DEPTH.size);
    expect(b.y).toBeGreaterThan(SURFACE);
    expect(b.x0).toBeGreaterThanOrEqual(ARENA.left + DEPTH.size / 2 + DEPTH.swayAmp);
    expect(spawn(arniAt(1700, SURFACE - 20))).toBeNull(); // out of the water (hopping): nothing to threaten
    expect(canDropDepth(1, 2)).toBe(true);
    expect(canDropDepth(2, 2)).toBe(false);
  });
  it("has a telegraph of about 0.6 s", () => {
    expect(DEPTH.telegraphMs).toBeGreaterThanOrEqual(500);
    expect(DEPTH.telegraphMs).toBeLessThanOrEqual(800);
  });
  it("next to the gate or the right wall it never gets pushed back onto Arni (it goes the other way, or is skipped)", () => {
    for (const ax of [ARENA.left + 5, ARENA.left + 40, ARENA.right - 5, ARENA.right - 40]) {
      for (const bottom of [SURFACE + 20, SURFACE + 60, 704]) {
        for (let i = 0; i < 200; i++) {
          const b = spawn(arniAt(ax, bottom), 60, mulberry(i * 7919 + 1))
          if (!b) continue;
          expect(overlaps(arniAt(ax, bottom), depthBananaRect(b)), `${ax},${bottom}`).toBe(false);
          expect(depthDodgeable(b, arniAt(ax, bottom))).toBe(true);
        }
      }
    }
  });
});

/** A small seeded random, so the property test is repeatable. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The property: whatever Arni does during the ripple, a banana that is released is dodgeable. Him at the gate,
 * mid-arena or at the right wall, at any depth, idle or stroking up (or fast, with fins), difficulties 1/5/10.
 */
describe("every released depth banana can be dodged by the doggy-paddle alone", () => {
  const DT = 16;
  const FLOOR = 704;
  const xs = [ARENA.left + 3, ARENA.left + 30, ARENA.left + 200, 1700, 1900, ARENA.right - 200, ARENA.right - 30, ARENA.right - 3];
  const bottoms = [SURFACE + 8, SURFACE + 30, SURFACE + 60, SURFACE + 100, FLOOR];

  /** After release: the dodge. If it isn't beside him he sidesteps (toward the side with room) at paddle speed while keeping his stroke; else he just swims on. */
  function hitDuringDodge(b0: DepthBanana, x: number, bottom: number, upV: number): boolean {
    let b = b0;
    let ax = x;
    let vx = 0;
    let bt = bottom;
    const away = ax - b.x0 === 0 ? (ax - ARENA.left > ARENA.right - ax ? -1 : 1) : Math.sign(ax - b.x0);
    const clearNow = Math.abs(ax - b.x0) >= DEPTH_CLEAR + DEPTH.margin;
    for (let t = 0; t < 6000; t += DT) {
      if (!clearNow) {
        vx = Math.min(SWIM.paddleSpeed, vx + SWIM.paddleAccel * (DT / 1000));
        ax = Math.max(ARENA.left + 15, Math.min(ARENA.right - 15, ax + away * vx * (DT / 1000)));
      }
      bt = Math.max(SURFACE + 1, Math.min(FLOOR, bt + upV * (DT / 1000))); // keeps stroking (up is negative)
      b = stepDepthBanana(b, DT);
      if (overlaps(arniAt(ax, bt), depthBananaRect(b))) return true;
    }
    return false;
  }

  it("holds over positions, depths, upward speeds and difficulties", () => {
    let released = 0;
    let skipped = 0;
    for (const d of [1, 5, 10]) {
      const sink = plantainConfig(d).depthSink;
      for (const x of xs) {
        for (const bottom of bottoms) {
          for (const upV of [0, -SWIM.strokeSpeed, -SWIM.finSpeed]) {
            for (let k = 0; k < 6; k++) {
              const rand = mulberry(d * 1000 + k * 37 + Math.round(x));
              const b = spawn(arniAt(x, bottom), sink, rand);
              if (!b) {
                skipped++;
                continue;
              }
              released++;
              expect(hitDuringDodge(b, x, bottom, upV), `d${d} x${x} bottom${bottom} vy${upV}`).toBe(false);
            }
          }
        }
      }
    }
    expect(released).toBeGreaterThan(300);
    expect(skipped).toBeGreaterThanOrEqual(0);
  });

  it("an Arni who moves during the ripple is rechecked on release: released bananas are dodgeable from wherever he went", () => {
    for (const d of [1, 5, 10]) {
      const sink = plantainConfig(d).depthSink;
      const b = spawn(arniAt(1700, 700), sink, () => 0.5)!;
      for (const x of xs) {
        for (const bottom of bottoms) {
          if (!depthDodgeable(b, arniAt(x, bottom))) continue;
          for (const upV of [0, -SWIM.strokeSpeed, -SWIM.finSpeed]) expect(hitDuringDodge(b, x, bottom, upV), `d${d} x${x} bottom${bottom} vy${upV}`).toBe(false);
        }
      }
    }
  });

  it("the rule isn't vacuous: right over a still Arni in the shallow deck is NOT dodgeable (so it is held back)", () => {
    const b = { x0: 1700, x: 1700, y: SURFACE + 17, sink: 100, ageMs: 0 };
    expect(depthDodgeable(b, arniAt(1700, 704))).toBe(false);
    expect(depthDodgeable(b, arniAt(1700 + DEPTH_CLEAR + DEPTH.margin, 704))).toBe(true);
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
