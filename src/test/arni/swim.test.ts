import { describe, it, expect } from "vitest";
import { initialPlayer, stepPlayer, type PlayerEnv, type PlayerEvent, type PlayerState } from "../../lib/arni/player.js";
import { emptyInput, type PlayerInput } from "../../lib/arni/input.js";
import { SWIM, TUNING as T } from "../../lib/arni/tuning.js";
import { existsSync } from "node:fs";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { abilitiesInReach, jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import {
  CLASSIC_POWERS,
  FINS_KEY,
  NEW_POWERS,
  POWER_INFO,
  TIMED_POWERS,
  grantPower,
  hasPower,
  initialPowers,
  lastsWholeLevel,
  loseTimedPowers,
  powerAssetList,
} from "../../lib/arni/powerups.js";
import { AMBER_CHARS, POWER_UP_KINDS } from "../../lib/arni/level/legend.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { WATER_TEST_DEF, WATER_TEST_LEVEL } from "../../lib/arni/level/levels/waterTestLevel.js";
import { waterProblems } from "../../lib/arni/water.js";

const DT = 1000 / 60;
const BODY = 78;

const input = (p: Partial<PlayerInput> = {}): PlayerInput => ({ ...emptyInput(), ...p });

/**
 * A stand-in world: the water line is at y = 0 (y grows downward, like the
 * game), Arni's feet are at `feet`, and nothing is solid. The scene reads
 * how much of him is under, so this does the same.
 */
class Pool {
  state: PlayerState = initialPlayer();
  feet: number;
  events: PlayerEvent[] = [];
  fins = false;
  /** The surface's own speed (px/s, negative = rising), as the scene reports it. */
  surfaceVy = 0;
  /** Water everywhere? (false: the world above the line, no water at all.) */
  wet = true;
  floorAt: number | null = null;

  constructor(feet: number) {
    this.feet = feet;
  }

  get submerged(): number {
    return Math.max(0, Math.min(1, this.feet / BODY));
  }

  env(partial: Partial<PlayerEnv> = {}): PlayerEnv {
    const grounded = this.floorAt !== null && this.feet >= this.floorAt;
    return {
      grounded,
      canStand: true,
      vx: this.state.vx,
      vy: this.state.vy,
      ...(this.wet ? { water: { submerged: this.submerged, surfaceVy: this.surfaceVy } } : {}),
      canSwim: this.fins,
      ...partial,
    };
  }

  step(i: Partial<PlayerInput> = {}, frames = 1, env: Partial<PlayerEnv> = {}): this {
    for (let n = 0; n < frames; n++) {
      const r = stepPlayer(this.state, input(i), this.env(env), DT);
      this.state = r.state;
      this.events.push(...r.events);
      this.feet += (this.state.vy * DT) / 1000;
      if (this.floorAt !== null && this.feet > this.floorAt) {
        this.feet = this.floorAt;
        this.state = { ...this.state, vy: 0 };
      }
      this.surface += (this.surfaceVy * DT) / 1000;
    }
    return this;
  }
  surface = 0;
}

describe("doggy-paddling (no fins)", () => {
  it("sinks gently, never faster than a slow drift", () => {
    const p = new Pool(300).step({}, 60);
    expect(p.state.swimming).toBe(true);
    expect(p.state.vy).toBeGreaterThan(0);
    expect(p.state.vy).toBeLessThanOrEqual(SWIM.sinkSpeed + 1);
    expect(SWIM.sinkSpeed).toBeLessThan(T.maxFallSpeed / 10);
  });

  it("water slows a fall: diving in at speed brakes to the sink speed", () => {
    const p = new Pool(40);
    p.state = { ...p.state, vy: 900 };
    p.step({}, 40);
    expect(p.state.vy).toBeLessThanOrEqual(SWIM.sinkSpeed + 1);
  });

  it("paddles slowly sideways, far slower than running", () => {
    const p = new Pool(300).step({ right: true }, 90);
    expect(p.state.vx).toBeCloseTo(SWIM.paddleSpeed, 0);
    expect(SWIM.paddleSpeed).toBeLessThan(T.runSpeed / 1.5);
    expect(p.state.facing).toBe(1);
  });

  it("holding down dives slowly", () => {
    const p = new Pool(300).step({ down: true }, 60);
    expect(p.state.vy).toBeCloseTo(SWIM.diveSpeed, 0);
  });

  it("JUMP strokes upward, weakly (much weaker than a jump)", () => {
    const p = new Pool(300).step({ jump: true });
    expect(p.state.vy).toBeCloseTo(-SWIM.strokeSpeed, 0);
    expect(p.events).toContain("stroke");
    expect(SWIM.strokeSpeed).toBeLessThan(T.jumpVelocity / 2);
  });

  it("the stroke repeats while JUMP is held, and when tapped again", () => {
    const held = new Pool(300).step({ jump: true }, 60);
    expect(held.events.filter((e) => e === "stroke").length).toBeGreaterThanOrEqual(2);
    const tapped = new Pool(300);
    for (let i = 0; i < 3; i++) tapped.step({ jump: true }).step({}, 12);
    expect(tapped.events.filter((e) => e === "stroke")).toHaveLength(3);
  });

  it("can always reach the surface and hop out, from any depth", () => {
    for (const depth of [100, 400, 1200]) {
      const p = new Pool(depth);
      let frames = 0;
      while (!p.events.includes("surfaceHop") && frames++ < 60 * 40) p.step({ jump: true });
      expect(p.events, `from ${depth}px down`).toContain("surfaceHop");
    }
  });

  it("at the surface JUMP hops out, higher than a stroke", () => {
    const p = new Pool(BODY * 0.6).step({ jump: true });
    expect(p.events).toContain("surfaceHop");
    expect(p.events).not.toContain("stroke");
    expect(p.state.vy).toBeCloseTo(-SWIM.hopSpeed, 0);
    expect(SWIM.hopSpeed).toBeGreaterThan(SWIM.strokeSpeed);
    expect(SWIM.hopSpeed).toBeLessThan(T.jumpVelocity);
  });

  it("deep down JUMP is a stroke, not a hop", () => {
    const p = new Pool(300).step({ jump: true });
    expect(p.events).not.toContain("surfaceHop");
  });

  it("works from the pool floor too", () => {
    const p = new Pool(200);
    p.floorAt = 200;
    p.step({}, 5).step({ jump: true });
    expect(p.state.vy).toBeLessThan(0);
  });

  it("no ground pound in the water: down just dives", () => {
    const p = new Pool(300);
    p.step({ down: true }, 1, { canPound: true });
    expect(p.events).not.toContain("poundStart");
    expect(p.state.pounding).toBe(false);
    expect(p.state.vy).toBeLessThan(T.poundSpeed / 4);
  });

  it("a pound already under way ends when he hits the water", () => {
    const p = new Pool(300);
    p.state = { ...p.state, pounding: true, vy: T.poundSpeed };
    p.step({}, 20);
    expect(p.state.pounding).toBe(false);
    expect(p.state.vy).toBeLessThan(T.poundSpeed / 2);
  });

  it("can't crouch, slide or glide while swimming; a crouch pose stands up", () => {
    const p = new Pool(300);
    p.state = { ...p.state, pose: "crouch", gliding: true };
    p.step({ down: true });
    expect(p.state.pose).toBe("stand");
    expect(p.state.gliding).toBe(false);
  });

  it("the tail whip still works in the water", () => {
    const p = new Pool(300).step({ attack: true });
    expect(p.events).toContain("whip");
    expect(p.state.attackMs).toBeGreaterThan(0);
  });

  it("a hurt Arni can't stroke while stunned, but still never sinks fast", () => {
    const p = new Pool(300);
    p.state = { ...p.state, stunMs: 300 };
    p.step({ jump: true }, 5);
    expect(p.events).not.toContain("stroke");
  });

  it("splashes going in and coming out, with some give so the surface doesn't flicker", () => {
    const p = new Pool(-100);
    p.wet = true;
    p.step({}, 1);
    expect(p.events).not.toContain("splashIn");
    p.feet = BODY * 0.6;
    p.step({}, 1);
    expect(p.events).toContain("splashIn");
    p.feet = BODY * 0.5; // between the two thresholds: still swimming
    p.step({}, 1);
    expect(p.state.swimming).toBe(true);
    expect(p.events.filter((e) => e === "splashOut")).toHaveLength(0);
    p.feet = BODY * 0.2;
    p.step({}, 1);
    expect(p.state.swimming).toBe(false);
    expect(p.events).toContain("splashOut");
  });
});

describe("the jet pack and water", () => {
  it("swimming, JUMP still swims up: the jet pack doesn't fire under water", () => {
    const p = new Pool(300);
    p.step({}, 5);
    expect(p.state.swimming).toBe(true);
    p.step({ jump: true }, 3, { canJet: true });
    expect(p.state.swimming).toBe(true);
    expect(p.state.jetting).toBe(false);
  });

  it("flying down into the water keeps flying (no swim) and splashes", () => {
    const p = new Pool(0);
    p.wet = false;
    p.step({ jump: true }, 1, { canJet: true });
    expect(p.state.jetting).toBe(true);
    p.wet = true;
    p.feet = BODY * 0.8;
    p.events = [];
    p.step({ jump: true }, 1, { canJet: true });
    expect(p.state.jetting).toBe(true);
    expect(p.state.swimming).toBe(false);
    expect(p.events).toContain("splashIn");
  });
});

describe("swim fins", () => {
  const finned = (feet = 300): Pool => {
    const p = new Pool(feet);
    p.fins = true;
    return p;
  };

  it("swim fast sideways, faster than running", () => {
    const p = finned().step({ right: true }, 60);
    expect(p.state.vx).toBeCloseTo(SWIM.finSpeed, 0);
    expect(SWIM.finSpeed).toBeGreaterThan(T.runSpeed);
    expect(SWIM.finSpeed).toBeGreaterThan(SWIM.paddleSpeed * 2);
    const left = finned().step({ left: true }, 60);
    expect(left.state.vx).toBeCloseTo(-SWIM.finSpeed, 0);
  });

  it("swim straight up and down with the arrows (JUMP counts as up)", () => {
    const up = finned(1000).step({ up: true }, 60);
    expect(up.state.vy).toBeCloseTo(-SWIM.finVertSpeed, 0);
    const jump = finned(1000).step({ jump: true }, 60);
    expect(jump.state.vy).toBeCloseTo(-SWIM.finVertSpeed, 0);
    const down = finned().step({ down: true }, 60);
    expect(down.state.vy).toBeCloseTo(SWIM.finVertSpeed, 0);
  });

  it("go diagonal", () => {
    const p = finned().step({ right: true, down: true }, 60);
    expect(p.state.vx).toBeGreaterThan(0);
    expect(p.state.vy).toBeGreaterThan(0);
  });

  it("hover where he is with nothing pressed (no sinking), and stop quickly", () => {
    const p = finned().step({ right: true, down: true }, 60).step({}, 30);
    expect(Math.abs(p.state.vx)).toBeLessThan(1);
    expect(Math.abs(p.state.vy)).toBeLessThan(1);
  });

  it("are far quicker to reach the surface than paddling", () => {
    const rise = (fins: boolean): number => {
      const p = new Pool(600);
      p.fins = fins;
      let n = 0;
      while (!p.events.includes("surfaceHop") && n++ < 60 * 60) p.step({ jump: true });
      return n;
    };
    expect(rise(true)).toBeLessThan(rise(false) / 2);
  });

  it("also hop out of the water at the surface", () => {
    const p = finned(BODY * 0.6).step({ jump: true });
    expect(p.events).toContain("surfaceHop");
  });

  it("kick with a sound as he sets off, not every frame", () => {
    const p = finned().step({ right: true }, 60);
    const kicks = p.events.filter((e) => e === "finKick").length;
    expect(kicks).toBeGreaterThanOrEqual(1);
    expect(kicks).toBeLessThanOrEqual(3);
    expect(p.events).not.toContain("stroke");
  });

  it("do nothing out of the water", () => {
    const dry = new Pool(-300);
    dry.wet = false;
    dry.fins = true;
    const plain = new Pool(-300);
    plain.wet = false;
    for (let n = 0; n < 40; n++) {
      dry.step({ right: n % 7 < 3, jump: n % 11 === 0 });
      plain.step({ right: n % 7 < 3, jump: n % 11 === 0 });
    }
    expect(dry.state).toEqual(plain.state);
    expect(dry.state.swimming).toBe(false);
  });
});

describe("the tide carries a swimmer", () => {
  it("a rising tide lifts a swimmer with it (no fins, nothing pressed)", () => {
    const p = new Pool(300);
    p.surfaceVy = -90;
    p.step({}, 30);
    expect(p.state.vy).toBeCloseTo(-90, 0);
  });

  it("a falling tide carries him down with it, even when it falls faster than sinking", () => {
    const p = new Pool(300);
    p.surfaceVy = 90;
    p.step({}, 30);
    expect(p.state.vy).toBeCloseTo(90, 0);
    const f = new Pool(300);
    f.fins = true;
    f.surfaceVy = 90;
    f.step({}, 30);
    expect(f.state.vy).toBeCloseTo(90, 0);
  });

  it("a swimmer riding a falling tide doesn't splash in and out again and again", () => {
    for (const fins of [false, true]) {
      const p = new Pool(BODY * 0.5);
      p.fins = fins;
      p.step({}, 5);
      p.events = [];
      // The sandbox tide's fall: 192px over 3s, smoothstep (peaks near 96px/s).
      const total = 3000;
      for (let t = 0; t < total; t += DT) {
        const x = t / total;
        p.surfaceVy = (192 * 6 * x * (1 - x)) / (total / 1000);
        p.step({});
      }
      const splashes = p.events.filter((e) => e === "splashIn" || e === "splashOut").length;
      expect(splashes, fins ? "fins" : "paddling").toBeLessThanOrEqual(1);
    }
  });

  it("with fins he still hovers with the water: lifted by a rising tide, still when it's low", () => {
    const rising = new Pool(300);
    rising.fins = true;
    rising.surfaceVy = -90;
    rising.step({}, 30);
    expect(rising.state.vy).toBeCloseTo(-90, 0);
    const still = new Pool(300);
    still.fins = true;
    still.step({}, 30);
    expect(still.state.vy).toBeCloseTo(0, 0);
  });

  it("pressing a direction beats the tide's push", () => {
    const p = new Pool(300);
    p.surfaceVy = -90;
    p.step({ down: true }, 60);
    expect(p.state.vy).toBeCloseTo(SWIM.diveSpeed, 0);
  });
});

describe("flag off: Arni's dry physics are unchanged", () => {
  /**
   * A fixed, scripted run through the dry moves (run, jump, crouch, charge,
   * slide, pound, glide, whip, cling, wall kick, jet thrust, knockback
   * stun) with no water in the env, boiled down to a fingerprint: a
   * position-weighted sum, the sum of |vx|+|vy|, and a hash of the event log
   * (so offsetting differences can't cancel). The numbers were taken from
   * stepPlayer at the merge base, before swimming existed, and re-pinned when
   * the jet pack moved from SPECIAL to JUMP (its stretch now holds JUMP).
   */
  function fingerprint(extraEnv: Partial<PlayerEnv>): { sum: number; abs: number; events: string; hash: number; kinds: string } {
    let state = initialPlayer();
    let seed = 12345;
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    let y = 0; // feet above the floor
    let sum = 0;
    let abs = 0;
    let hash = 7;
    const log: string[] = [];
    let held = input();
    for (let n = 0; n < 2400; n++) {
      if (n % 25 === 0) held = input({ left: rnd() < 0.3, right: rnd() < 0.5, down: rnd() < 0.25, jump: rnd() < 0.4, attack: rnd() < 0.2 });
      // Scripted stretches: a hit (knockback stun), a clinging wall kick (jump released, then pressed), jet thrust.
      if (n % 400 === 100) state = { ...state, stunMs: 400 };
      if (n % 300 >= 230 && n % 300 < 236) held = input({ right: true, jump: false });
      if (n % 300 === 236) held = input({ right: true, jump: true });
      const canJet = n % 500 >= 300 && n % 500 < 340;
      const step = canJet ? { ...held, jump: true } : held; // the jet pack flies on JUMP held in the air
      const grounded = y <= 0;
      const r = stepPlayer(
        state,
        step,
        { grounded, canStand: true, canPound: true, canGlide: true, canClimb: n % 300 > 200, wallLeft: n % 90 < 30, wallRight: n % 70 < 20 || (n % 300 >= 230 && n % 300 < 240), canJet, vx: state.vx, vy: state.vy, ...extraEnv },
        DT,
      );
      state = r.state;
      y = Math.max(0, y - (state.vy * DT) / 1000);
      sum += state.vx * 3 + state.vy * 7 + y;
      abs += Math.abs(state.vx) + Math.abs(state.vy);
      for (const e of r.events) {
        log.push(e);
        for (let i = 0; i < e.length; i++) hash = (hash * 31 + e.charCodeAt(i) + n) % 1000003;
      }
    }
    const counts: Record<string, number> = {};
    for (const e of log) counts[e] = (counts[e] ?? 0) + 1;
    const kinds = Object.keys(counts)
      .sort()
      .map((k) => `${k}=${counts[k]}`)
      .join(",");
    return { sum: Math.round(sum * 100) / 100, abs: Math.round(abs * 100) / 100, events: log.join(",").length + ":" + log.length, hash, kinds };
  }

  it("runs the same script to the same numbers, with no water or with a dry reading", () => {
    const base = fingerprint({});
    expect(base).toEqual(PINNED);
    expect(fingerprint({ water: { submerged: 0, surfaceVy: 0 } })).toEqual(base);
    expect(fingerprint({ canSwim: true })).toEqual(base);
  });

  it("the dry state gets the two new fields at their idle values only", () => {
    const s = initialPlayer();
    expect(s.swimming).toBe(false);
    expect(s.strokeMs).toBe(0);
    expect(s.wet).toBe(false);
  });
});

const PINNED = {sum: 1547213.22, abs: 1072517.67, events: "1125:150", hash: 149977, kinds: "chargeReady=6,chargedJump=1,cling=13,crouch=10,glideEnd=7,glideStart=7,jetEnd=3,jetStart=3,jump=19,land=21,ledgePop=6,poundLand=8,poundStart=8,slideEnd=5,slideStart=9,stand=8,wallKick=3,whip=13"};

describe("the swim fins power", () => {
  it("is a contextual, level-long movement power that survives losing your last heart", () => {
    expect(NEW_POWERS).toContain("fins");
    expect(POWER_INFO.fins.slot).toBe("contextual");
    expect(lastsWholeLevel("fins")).toBe(true);
    let p = grantPower(initialPowers(), "fins");
    expect(hasPower(p, "fins")).toBe(true);
    p = loseTimedPowers(p);
    expect(hasPower(p, "fins")).toBe(true);
  });

  it("stacks with the SPECIAL powers (it takes no button)", () => {
    const p = grantPower(grantPower(initialPowers(), "jetpack"), "fins");
    expect(hasPower(p, "jetpack")).toBe(true);
    expect(hasPower(p, "fins")).toBe(true);
  });

  it("has an unused amber letter in the legend, and a pickup kind", () => {
    expect(POWER_UP_KINDS).toContain("fins");
    expect(Object.entries(AMBER_CHARS).filter(([, v]) => v === "fins")).toHaveLength(1);
    const letter = Object.keys(AMBER_CHARS).find((k) => AMBER_CHARS[k] === "fins")!;
    const level = parseLevel(["..", `P${letter}`, "##"].map((r) => r.padEnd(2, ".")));
    expect(Object.values(level.amberContents)).toContain("fins");
  });

  it("has a pickup/badge icon and a gear sprite in the preview asset list, with real files", () => {
    const list = powerAssetList();
    expect(list.map((a) => a.key)).toContain("powerup-fins");
    expect(list.map((a) => a.key)).toContain(FINS_KEY);
    for (const a of list.filter((x) => x.key === "powerup-fins" || x.key === FINS_KEY))
      expect(existsSync(`public/arni/assets/${a.file}`), a.file).toBe(true);
  });

  it("has sounds (the fin kick, a splash, a stroke), each with a goat-mode bleat", () => {
    for (const id of ["fins", "splash", "stroke"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
    }
  });
});

describe("reachability with water", () => {
  /** A pit, 10 wide and 4 deep, with a ledge each side (row 8 is the ledges' floor). */
  const rows = [
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
    "P.................",
    "####..........####",
    "####..........####",
    "####..........####",
    "####..........####",
    "##################",
  ];
  const level = parseLevel(rows);
  const reach = jumpReach();
  const farLedge = "14,7";

  it("dry, the model lets Arni jump out of the pit (the live rules)", () => {
    expect(reachableCells(level, reach).has(farLedge)).toBe(true);
  });

  it("with water over the whole pit he swims to the far ledge (the surface is level with it)", () => {
    expect(reachableCells(level, reach, new Set(), 8).has(farLedge)).toBe(true);
  });

  it("a hop out of the water reaches a ledge a little above the surface", () => {
    // Surface at row 9: the ledges' tops are one tile (64px) above the line.
    expect(reachableCells(level, reach, new Set(), 9).has(farLedge)).toBe(true);
  });

  it("but not one way above it: a swimmer can't jump like a runner (the dry model said yes)", () => {
    // Surface at row 11: the ledges are 4 tiles above the line, past the hop.
    expect(reachableCells(level, reach, new Set(), 11).has(farLedge)).toBe(false);
    expect(reachableCells(level, reach).has(farLedge)).toBe(true);
  });

  it("a solid ceiling on the water line stops a hop out (no room to rise above the surface)", () => {
    // Surface at row 4; water under a thick ceiling (rows 1-3); a closed room at the end.
    const capped = parseLevel([
      "#P.#################",
      "##.############...##",
      "##.############.E.##",
      "##.############...##",
      "#..............#####",
      "#..............#####",
      "#..............#####",
      "####################",
    ]);
    expect(unreachableThings(capped, reach, 4).map((u) => `${u.what} ${u.tx},${u.ty}`)).toContain("egg 16,2");
    expect(reachableCells(capped, reach, new Set(), 4).has("15,3")).toBe(false);
  });

  it("a one-tile gap over the water isn't enough: his standing body is taller than a tile", () => {
    const gap = parseLevel([
      "#P.#################",
      "##.############...##",
      "##.############.E.##",
      "##.###########....##",
      "#..............#####",
      "#..............#####",
      "#..............#####",
      "#..............#####",
      "#..............#####",
      "####################",
    ]);
    expect(unreachableThings(gap, reach, 4).map((u) => `${u.what} ${u.tx},${u.ty}`)).toContain("egg 16,2");
    expect(reachableCells(gap, reach, new Set(), 4).has("15,3")).toBe(false);
  });

  it("with open air over the water the same hop is fine", () => {
    const open = parseLevel([
      "P...................",
      "..................##",
      "................E.##",
      "..................##",
      "#..............#####",
      "#..............#####",
      "#..............#####",
      "####################",
    ]);
    expect(reachableCells(open, reach, new Set(), 4).has("15,3")).toBe(true);
  });

  it("the pool floor stays reachable from the ledge, and a swimmer can cross to the far side's floor", () => {
    const cells = reachableCells(level, reach, new Set(), 9);
    expect(cells.has("13,11")).toBe(true);
    expect(cells.has("4,11")).toBe(true);
  });

  it("the sandbox is fully reachable without fins, at low tide and at high tide", () => {
    const sandbox = parseLevel(WATER_TEST_LEVEL);
    expect(waterProblems(sandbox, WATER_TEST_DEF)).toEqual([]);
    if (WATER_TEST_DEF.kind !== "tide") throw new Error("the sandbox is a tide");
    for (const row of [WATER_TEST_DEF.low, WATER_TEST_DEF.high])
      expect(unreachableThings(sandbox, reach, row), `surface row ${row}`).toEqual([]);
    expect(unreachableThings(sandbox, reach)).toEqual([]);
  });

  it("the sandbox's fins amber can be reached without fins, and nothing needs them", () => {
    const sandbox = parseLevel(WATER_TEST_LEVEL);
    expect(Object.values(sandbox.amberContents)).toContain("fins");
    expect(abilitiesInReach(sandbox, reach).has("fins")).toBe(true);
  });
});

describe("flag off: the live game has none of it", () => {
  it("the live power list and asset manifest are v1's", () => {
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    expect(Object.keys(ASSETS)).not.toContain("powerup-fins");
    expect(Object.keys(ASSETS)).not.toContain(FINS_KEY);
    expect(TIMED_POWERS).toContain("fins");
  });
});
