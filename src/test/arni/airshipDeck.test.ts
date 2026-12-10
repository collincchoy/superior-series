import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { findArenas } from "../../lib/arni/arena.js";
import { FINALE_STAGES, stageProblems } from "../../lib/arni/bossStages.js";
import { VIEW_HEIGHT, VIEW_WIDTH, TILE_SIZE as T } from "../../lib/arni/constants.js";
import { BOSSES, type BossInstance } from "../../lib/arni/bossDef.js";
import { SKY_REX, SKY_REX_SCHEDULE, moveAt, skyRexPhase } from "../../lib/arni/skyRex.js";
import { DECK_ART, deckAssetList } from "../../lib/arni/airshipDeckArt.js";
import { CLOUD_COUNT, DECK_HOOK, CLOUD_SPEED_MIN, deckDressing, makeCloudPool, stepClouds } from "../../lib/arni/airshipDeck.js";
import { STAGE_HOOKS } from "../../lib/arni/scenes/systems/stageHooks.js";
import { LEVELS, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { resolvePreview } from "../../lib/arni/preview.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { isNonCreature } from "../../lib/arni/goatCoverage.js";

// Recorded from main before this PR: the pure logic is untouched, so this must never change here.
const GOLDEN_MODES = ["intro", "pause", "jump", "pause", "windup", "charge", "dizzy", "pause", "windup", "dash", "dizzy", "pause", "jump", "pause"];
const assetDir = join(__dirname, "../../../public/arni/assets");
const def = LEVELS.find((l) => l.id === "w5-5")!;
const level = parseLevel(def.rows);
const [arena] = findArenas(level);

/** Past his intro, then one whipped-back ball (he is dizzy) and a whip: one hit taken. */
function takeHit(rex: BossInstance): void {
  for (let i = 0; i < 200; i++) rex.step({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true }, 16);
  rex.hit("reflect");
  expect(rex.hit("whip")).toBe("hit");
}

describe("the deck stage (D4c)", () => {
  it("is the finale's second stage (D4d adds the roof after it), with a hook of its own that exists", () => {
    expect(FINALE_STAGES.map((s) => s.id)).toEqual(["rigging", "deck", "roof"]);
    const deck = FINALE_STAGES[1];
    expect(deck.hook).toBe(DECK_HOOK);
    expect(STAGE_HOOKS[DECK_HOOK]).toBeDefined();
    expect(deck.endsAt).toBe(2 / 3); // the hit that opens phase 3 hands over to the roof
    expect(stageProblems(FINALE_STAGES, 2, [6, 9])).toEqual([]);
  });

  it("a game over on the deck puts Sky Rex back to the deck's starting health (full, at the start of the stage)", () => {
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    const full = rex.hitsLeft();
    takeHit(rex);
    takeHit(rex);
    expect(rex.hitsLeft()).toBe(full - 2);
    rex.restartStage();
    expect(rex.hitsLeft()).toBe(full);
    expect(rex.defeated()).toBe(false);
  });

  it("a later stage (carry) is what a restart returns to, not the fight's start", () => {
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    const full = rex.hitsLeft();
    takeHit(rex);
    rex.carry();
    takeHit(rex);
    rex.restartStage();
    expect(rex.hitsLeft()).toBe(full - 1);
  });

  it("phases 1 and 2 behave as today: the schedules and phase thresholds are pinned (golden)", () => {
    expect(SKY_REX_SCHEDULE[1]).toEqual(["jump", "charge", "dash", "jump", "dash"]);
    expect(SKY_REX_SCHEDULE[2]).toEqual(["cannon", "charge", "jump", "cannon", "dash", "jump"]);
    expect(SKY_REX_SCHEDULE[3]).toEqual(["fireDash", "jump", "cannon", "charge", "fireDash", "dash"]);
    expect([0, 1, 2, 3, 4, 5, 6].map((h) => skyRexPhase(h, 2))).toEqual([1, 1, 2, 2, 3, 3, 3]);
    expect([0, 1, 2, 3, 4, 5, 6].map((s) => moveAt(1, s))).toEqual(["jump", "charge", "dash", "jump", "dash", "jump", "charge"]);
    expect([SKY_REX.introMs, SKY_REX.tauntEvery, SKY_REX.dashWindupMs, SKY_REX.dashMaxSpeed]).toEqual([1500, 4, 480, 900]);
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    expect([rex.maxHits(), rex.width, rex.height]).toEqual([6, 108, 148]);
  });

  it("phases 1-2 play out the same: a fixed-clock run's move sequence is pinned (golden)", () => {
    const rex = BOSSES.skyRex({ difficulty: 3, hard: false }, {});
    const moves: string[] = [];
    let last = "";
    for (let t = 0; t < 60_000 && moves.length < 14; t += 16) {
      const arniDx = -200 - ((t / 1000) | 0) % 5 * 20;
      rex.step({ arniDx, arniDy: 0, wallAhead: t % 3000 > 2500, grounded: true }, 16);
      const m = rex.mode();
      if (m !== last) { moves.push(m); last = m; }
      if (m === "dizzy" && moves.length % 3 === 0) rex.hit("whip");
    }
    expect(moves).toEqual(GOLDEN_MODES);
  });

  it("with the preview off the dressing makes nothing (the hook asks the scene for no object)", () => {
    resolvePreview("?preview=off", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    const touched: string[] = [];
    const host = new Proxy({}, { get: (_t, p) => { touched.push(String(p)); throw new Error("scene touched"); } });
    const ctx = { host } as never;
    STAGE_HOOKS[DECK_HOOK].enter?.({ ctx, stage: FINALE_STAGES[1], index: 1, arena });
    STAGE_HOOKS[DECK_HOOK].update?.({ ctx, stage: FINALE_STAGES[1], index: 1, arena }, 16);
    expect(touched).toEqual([]);
  });

  it("the finale is not in the live level list", () => {
    expect(levelsInPlay(false, true).some((l) => l.id === "w5-5")).toBe(false);
  });
});

describe("deck dressing layout", () => {
  const d = deckDressing(arena);
  const deckY = (arena.floorTy + 1) * T;
  const left = arena.gateTx * T;
  const right = (arena.rightTx + 1) * T;

  it("has hull planks under the deck, a rail on it, masts with rigging, and a balloon above", () => {
    expect(d.hull.y).toBeGreaterThanOrEqual(deckY + 16); // just under the brass cap
    expect(d.hull.height).toBeGreaterThanOrEqual(4 * T);
    expect(d.hull.x).toBe(left);
    expect(d.hull.width).toBe(right - left);
    expect(d.rail.y + T).toBe(deckY); // sits on the deck surface
    expect(d.masts.length).toBeGreaterThanOrEqual(2);
    for (const m of d.masts) {
      expect(m.x).toBeGreaterThan(left);
      expect(m.x).toBeLessThan(right);
      expect(m.bottom).toBe(deckY);
    }
    expect(d.balloon.bottom).toBeLessThan(deckY - 2 * T); // clear of the gantry ledges
  });

  it("the balloon's belly is in view above the deck (the follow camera shows about 330px above it)", () => {
    expect(deckY - d.balloon.bottom).toBeGreaterThan(2 * T);
    expect(deckY - d.balloon.bottom).toBeLessThan(5 * T);
  });

  it("is the same every time", () => {
    expect(deckDressing(arena)).toEqual(d);
  });
});

describe("clouds rushing past", () => {
  it("is a fixed pool: the same slot objects every frame, nothing created", () => {
    const pool = makeCloudPool();
    expect(pool).toHaveLength(CLOUD_COUNT);
    const ids = pool.slice();
    for (let i = 0; i < 600; i++) stepClouds(pool, 16);
    expect(pool).toHaveLength(CLOUD_COUNT);
    pool.forEach((s, i) => expect(s).toBe(ids[i]));
  });

  it("rushes leftward, wraps round to the right once off screen, and stays in the sky band", () => {
    const pool = makeCloudPool();
    for (const s of pool) {
      expect(s.speed).toBeGreaterThanOrEqual(CLOUD_SPEED_MIN);
      expect(s.y).toBeGreaterThan(0);
      expect(s.y).toBeLessThan(VIEW_HEIGHT - 2 * T);
    }
    for (let i = 0; i < 5000; i++) {
      const before = pool.map((s) => s.x);
      stepClouds(pool, 16);
      pool.forEach((s, k) => {
        if (s.x > before[k]) expect(before[k]).toBeLessThan(0); // only a wrap moves one right, from off screen
        expect(s.x).toBeLessThanOrEqual(VIEW_WIDTH + s.half * 2);
        expect(s.x).toBeGreaterThanOrEqual(-s.half * 2);
      });
    }
  });

  it("a long frame (a tab coming back) never throws a cloud far away", () => {
    const pool = makeCloudPool();
    stepClouds(pool, 60_000);
    for (const s of pool) expect(s.x).toBeGreaterThanOrEqual(-s.half * 2);
  });

  it("starts spread across the screen, not all off to one side", () => {
    const xs = makeCloudPool().map((s) => s.x);
    expect(Math.max(...xs)).toBeGreaterThan(VIEW_WIDTH * 0.6);
    expect(Math.min(...xs)).toBeLessThan(VIEW_WIDTH * 0.4);
  });
});

describe("deck art", () => {
  const list = deckAssetList();
  it("lists every texture once, prefixed, outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(DECK_ART).sort());
    for (const k of keys) {
      expect(k.startsWith("skyrex-d-"), k).toBe(true);
      expect(k in ASSETS, k).toBe(false);
    }
  });
  it("has a Safari-safe basic-shape SVG of the listed size on disk for each", () => {
    for (const a of list) {
      const path = join(assetDir, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`height="${a.height}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|<filter|<mask|<clipPath|clip-path|filter=|mask=|paint-order|vector-effect|<use[^>]*\shref=|<image|<text/);
    }
  });
  it("is scenery, not creatures: no goat look is needed (and none exists)", () => {
    for (const a of list) {
      expect(isNonCreature(a.key), a.key).toBe(true);
      expect(GOAT_SKINS[a.key], a.key).toBeUndefined();
    }
  });
});
