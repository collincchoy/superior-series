import { describe, it, expect } from "vitest";
import { BOSSES, FINAL_BOSS, bossName, type BossAction, type BossSense } from "../../lib/arni/bossDef.js";
import { BOSS_INFO } from "../../lib/arni/bossInfo.js";
import { bossConfig } from "../../lib/arni/boss.js";
import { SPLIT } from "../../lib/arni/bananaSplit.js";
import { PLANTAIN, plantainConfig } from "../../lib/arni/plantain.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { BOSS_SONGS, FINAL_BOSS_SONG } from "../../lib/arni/decorations.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";
import { victoryText } from "../../lib/arni/victory.js";
import { findArena } from "../../lib/arni/arena.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { levelGoal } from "../../lib/arni/goal.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";
import { abilitiesInReach, jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { SKYREX_TEST_LEVEL } from "../../lib/arni/level/levels/skyRexTestLevel.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { SKY_REX, SKY_REX_BOSS as B, SKY_REX_SCHEDULE, moveAt, skyRexConfig, skyRexPhase, type SkyRexMove, type SkyRexPhase, type SkyRexState } from "../../lib/arni/skyRex.js";
import { SKY_REX_ART } from "../../lib/arni/skyRexArt.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";

const DT = 16;
const sense = (o: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...o });

interface Run {
  s: SkyRexState;
  ms: number;
  events: string[];
  actions: BossAction[];
  vx: number[];
  jumps: number[];
}

/** Step until `until` holds (or `maxMs` runs out), collecting what the boss did. */
function run(from: SkyRexState, until: (s: SkyRexState) => boolean, senseAt: (s: SkyRexState, ms: number) => BossSense = () => sense(), maxMs = 30000): Run {
  const r: Run = { s: from, ms: 0, events: [], actions: [], vx: [], jumps: [] };
  while (r.ms < maxMs) {
    const out = B.step(r.s, senseAt(r.s, r.ms), DT);
    r.s = out.state;
    r.events.push(...out.events);
    r.actions.push(...out.actions);
    r.vx.push(out.vx);
    if (out.jump) r.jumps.push(out.jump);
    r.ms += DT;
    if (until(r.s)) break;
  }
  return r;
}

/** A boss about to begin `move` in `phase`: paused, with the move next in the schedule. */
function about(move: SkyRexMove, phase: SkyRexPhase = 1, difficulty = 5): SkyRexState {
  const base = B.initial(difficulty, {}) as SkyRexState;
  const step = SKY_REX_SCHEDULE[phase].indexOf(move);
  if (step < 0) throw new Error(`${move} is not in phase ${phase}`);
  const hpp = base.cfg.hitsPerPhase;
  return { ...base, phase, hits: (phase - 1) * hpp, mode: "pause", t: 100000, step, facing: -1 };
}

/** Walls: a charge or dash that has gone on this long has hit the wall. */
const WALL_AFTER_MS = 500;
const wallAfter = (s: SkyRexState, ms: number): BossSense => sense({ wallAhead: (s.mode === "charge" || s.mode === "dash") && s.t > WALL_AFTER_MS && ms > 0 });

describe("Sky Rex: his numbers", () => {
  it("has more health than v1 Rex at every difficulty, and more still at the top", () => {
    for (let d = 1; d <= 10; d++) {
      const inst = BOSSES.skyRex(d, {});
      expect(inst.maxHits(), `difficulty ${d}`).toBeGreaterThan(bossConfig(d).hits);
      expect(inst.hitsLeft()).toBe(inst.maxHits());
    }
    expect(BOSSES.skyRex(3, {}).maxHits()).toBe(6);
    expect(BOSSES.skyRex(8, {}).maxHits()).toBe(9);
    expect(skyRexConfig(3).hitsPerPhase).toBe(2);
    expect(skyRexConfig(8).hitsPerPhase).toBe(3);
  });

  it("borrows Rex's charge and hop, Banana Split's speed-up for the dash, and Plantain's cannon speed", () => {
    for (const d of [1, 4, 7, 10]) {
      const c = skyRexConfig(d);
      const rex = bossConfig(d);
      expect(c.chargeSpeed).toBe(rex.phases[2].chargeSpeed);
      expect(c.hopVelocity).toBe(rex.hopVelocity);
      expect(c.hopSpeed).toBe(rex.hopSpeed);
      expect(c.windupMs).toBe(rex.windupMs);
      expect(c.dashSpeed).toBeCloseTo(c.chargeSpeed * SPLIT.speedUp, 5);
      expect(c.dashSpeed).toBeGreaterThan(c.chargeSpeed);
      expect(c.ballSpeed).toBe(plantainConfig(d).ballSpeed);
      expect(c.aimMs).toBe(PLANTAIN.aimMs);
    }
  });

  it("gets tougher with difficulty but keeps every open window long enough for a kid (about 2 s)", () => {
    for (let d = 1; d <= 10; d++) {
      const c = skyRexConfig(d);
      for (const ms of c.dizzyMs) expect(ms, `difficulty ${d}`).toBeGreaterThanOrEqual(2000);
      if (d > 1) {
        const easier = skyRexConfig(d - 1);
        expect(c.chargeSpeed).toBeGreaterThan(easier.chargeSpeed);
        expect(c.pauseMs).toBeLessThan(easier.pauseMs);
        expect(c.ballSpeed).toBeGreaterThan(easier.ballSpeed);
      }
    }
  });

  it("clamps an out-of-range difficulty", () => {
    expect(skyRexConfig(0)).toEqual(skyRexConfig(1));
    expect(skyRexConfig(99)).toEqual(skyRexConfig(15));
    expect(skyRexConfig(4.4)).toEqual(skyRexConfig(4));
  });

  it("is faster in phase 3 (shorter pauses and aim, quicker charge and dash)", () => {
    const c = skyRexConfig(5);
    expect(c.pace[1]).toBe(1);
    expect(c.pace[2]).toBeGreaterThanOrEqual(1);
    expect(c.pace[3]).toBeGreaterThan(c.pace[2]);
  });
});

describe("Sky Rex: which moves each phase has", () => {
  const has = (phase: SkyRexPhase, m: SkyRexMove) => SKY_REX_SCHEDULE[phase].indexOf(m) >= 0;

  it("phase 1: Rex's own charge and jump, plus the split dash; no cannon", () => {
    for (const m of ["jump", "charge", "dash"] as const) expect(has(1, m), m).toBe(true);
    expect(has(1, "cannon")).toBe(false);
    expect(has(1, "fireDash")).toBe(false);
  });

  it("phase 2: all of that plus Plantain's cannon", () => {
    for (const m of ["jump", "charge", "dash", "cannon"] as const) expect(has(2, m), m).toBe(true);
    expect(has(2, "fireDash")).toBe(false);
  });

  it("phase 3: both together (a cannon volley and a dash in one attack) as well as each on its own", () => {
    for (const m of ["jump", "charge", "dash", "cannon", "fireDash"] as const) expect(has(3, m), m).toBe(true);
  });

  it("every phase can be waited out: a charge, dash or whip-back opening comes round each cycle", () => {
    for (const p of [1, 2, 3] as const) {
      expect(SKY_REX_SCHEDULE[p].some((m) => m === "charge" || m === "dash" || m === "fireDash"), `phase ${p}`).toBe(true);
    }
  });

  it("never does the same move three times in a row, and the schedule wraps round", () => {
    for (const p of [1, 2, 3] as const) {
      const list = SKY_REX_SCHEDULE[p];
      for (let i = 0; i < list.length * 2; i++) {
        expect(moveAt(p, i)).toBe(list[i % list.length]);
        const three = [moveAt(p, i), moveAt(p, i + 1), moveAt(p, i + 2)];
        expect(new Set(three).size, `phase ${p} step ${i}`).toBeGreaterThan(1);
      }
    }
  });

  it("the phase comes from the hits taken", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map((h) => skyRexPhase(h, 2))).toEqual([1, 1, 2, 2, 3, 3, 3, 3]);
    expect([0, 2, 3, 5, 6, 8].map((h) => skyRexPhase(h, 3))).toEqual([1, 1, 2, 2, 3, 3]);
  });
});

describe("Sky Rex: the intro, taunts and pauses", () => {
  it("starts in the intro, taunts once, and then waits for the first move", () => {
    const s0 = B.initial(5, {}) as SkyRexState;
    expect(s0.mode).toBe("intro");
    expect(B.vulnerable(s0)).toBe(false);
    expect(B.harmless(s0)).toBe(true);
    const r = run(s0, (s) => s.mode !== "intro");
    expect(r.events.filter((e) => e === "taunt")).toHaveLength(1);
    expect(r.s.mode).toBe("pause");
    expect(r.ms).toBeGreaterThanOrEqual(SKY_REX.introMs - DT);
    expect(r.ms).toBeLessThanOrEqual(SKY_REX.introMs + 2 * DT);
  });

  it("faces Arni while he waits", () => {
    const r = run({ ...about("jump"), t: 0 }, () => true, () => sense({ arniDx: 200 }));
    expect(r.s.facing).toBe(1);
    const l = run({ ...about("jump"), t: 0 }, () => true, () => sense({ arniDx: -200 }));
    expect(l.s.facing).toBe(-1);
  });

  it("pauses between moves, shorter in phase 3", () => {
    const pauseLength = (phase: SkyRexPhase) => {
      const s = { ...about("jump", phase), t: 0 };
      return run(s, (x) => x.mode !== "pause").ms;
    };
    const c = skyRexConfig(5);
    expect(pauseLength(1)).toBeGreaterThanOrEqual(c.pauseMs - DT);
    expect(pauseLength(3)).toBeLessThan(pauseLength(1));
  });

  it("taunts every few moves with a line of his own", () => {
    const r = run(B.initial(5, {}) as SkyRexState, () => false, wallAfter, 60000);
    // an open window ends only when the player hits him: here nobody does, so he just keeps going
    expect(r.events.filter((e) => e === "taunt").length).toBeGreaterThanOrEqual(3);
  });
});

describe("Sky Rex: Rex's jump", () => {
  it("leaps at Arni once, hops by Rex's hop numbers, and is carried toward him in the air", () => {
    const c = skyRexConfig(5);
    const started = B.step(about("jump"), sense({ arniDx: 250 }), DT);
    expect(started.state.mode).toBe("jump");
    expect(started.jump).toBe(c.hopVelocity);
    expect(started.events).toContain("jump");
    const airborne = B.step(started.state, sense({ arniDx: 250, grounded: false }), DT);
    expect(Math.sign(airborne.vx)).toBe(1);
    expect(Math.abs(airborne.vx)).toBeGreaterThanOrEqual(c.hopSpeed);
    expect(airborne.jump).toBe(0);
  });

  it("only lands once he has been in the air a while (the first frame still reads 'grounded')", () => {
    const grounded = run(about("jump"), () => false, () => sense({ grounded: true }), skyRexConfig(5).jumpMinAirMs - 3 * DT);
    expect(grounded.s.mode).toBe("jump");
    const full = run(about("jump"), (s) => s.mode === "pause" && s.step === about("jump").step + 1, (_s, ms) => sense({ grounded: ms > 500 }), 5000);
    expect(full.events).toContain("land");
    expect(full.jumps).toHaveLength(1);
  });

  it("is never stuck in the air: a landing that never reports ends the jump anyway", () => {
    const r = run(about("jump"), (s) => s.mode !== "jump", () => sense({ grounded: false }), 10000);
    expect(r.s.mode).not.toBe("jump");
    expect(r.ms).toBeLessThanOrEqual(skyRexConfig(5).jumpMaxMs + 2 * DT);
  });

  it("hurts on touch and can't be hit while jumping", () => {
    const s = B.step(about("jump"), sense(), DT).state;
    expect(B.harmless(s)).toBe(false);
    expect(B.vulnerable(s)).toBe(false);
    expect(B.hit(s, "stomp").result).toBe("immune");
  });
});

describe("Sky Rex: Rex's charge", () => {
  it("winds up facing Arni, charges at Rex's speed until the wall, slams and gets dizzy", () => {
    const c = skyRexConfig(5);
    const r = run(about("charge"), (s) => s.mode === "dizzy", wallAfter, 10000);
    expect(r.s.mode).toBe("dizzy");
    expect(r.events.indexOf("windup")).toBeGreaterThanOrEqual(0);
    expect(r.events.indexOf("charge")).toBeGreaterThan(r.events.indexOf("windup"));
    expect(r.events.indexOf("slam")).toBeGreaterThan(r.events.indexOf("charge"));
    expect(r.events).toContain("dizzy");
    expect(r.vx.filter((v) => v !== 0)).toEqual(r.vx.filter((v) => v === -c.chargeSpeed));
    expect(Math.min(...r.vx)).toBe(-c.chargeSpeed);
  });

  it("stands still during the windup (the telegraph)", () => {
    const r = run(about("charge"), (s) => s.mode === "charge", wallAfter, 3000);
    // (the last frame is the first of the charge itself)
    expect(r.vx.slice(0, -1).every((v) => v === 0)).toBe(true);
    expect(r.ms).toBeGreaterThanOrEqual(skyRexConfig(5).windupMs - DT);
  });

  it("gets dizzy anyway if no wall comes (a timeout), so a fight can't stall", () => {
    const r = run(about("charge"), (s) => s.mode === "dizzy", () => sense({ wallAhead: false }), 20000);
    expect(r.s.mode).toBe("dizzy");
    expect(r.events).not.toContain("slam");
  });
});

describe("Sky Rex: Banana Split's split dash", () => {
  it("is faster than the charge, crosses to the wall and crashes into a dizzy spell", () => {
    const c = skyRexConfig(5);
    const r = run(about("dash"), (s) => s.mode === "dizzy", wallAfter, 10000);
    expect(r.events).toContain("dashWindup");
    expect(r.events).toContain("dash");
    expect(r.events).toContain("crash");
    expect(r.events).not.toContain("slam");
    expect(Math.min(...r.vx)).toBe(-c.dashSpeed);
    // the windup is the telegraph: nothing moves until the dash itself
    const firstMove = r.vx.findIndex((v) => v !== 0);
    expect(firstMove * DT).toBeGreaterThanOrEqual(c.dashWindupMs - DT);
  });

  it("dashes the way Arni stood when it began, either side", () => {
    const right = run(about("dash"), (s) => s.mode === "dash", () => sense({ arniDx: 400 }), 3000);
    expect(right.s.facing).toBe(1);
    const stepOut = B.step(right.s, sense({ arniDx: -400 }), DT);
    expect(stepOut.vx).toBeGreaterThan(0);
  });

  it("is a hit-and-run: can't be hit while dashing, and touching him hurts", () => {
    const s = run(about("dash"), (x) => x.mode === "dash", () => sense(), 3000).s;
    expect(B.vulnerable(s)).toBe(false);
    expect(B.harmless(s)).toBe(false);
    expect(B.hit(s, "whip").result).toBe("immune");
  });
});

describe("Sky Rex: the split dash reads differently from the charge", () => {
  const lines = (s: SkyRexState) => B.speedLines?.(s) ?? false;

  it("shows speed lines through the dash's wind-up and the dash itself", () => {
    const wind = run(about("dash"), (s) => s.mode === "windup", () => sense(), 3000).s;
    expect(lines(wind)).toBe(true);
    const dash = run(wind, (s) => s.mode === "dash", () => sense(), 3000).s;
    expect(lines(dash)).toBe(true);
  });

  it("not for the charge (same picture, no lines), nor when he stands, jumps or is dizzy", () => {
    const wind = run(about("charge"), (s) => s.mode === "windup", () => sense(), 3000).s;
    expect(lines(wind)).toBe(false);
    const charge = run(wind, (s) => s.mode === "charge", () => sense(), 3000).s;
    expect(lines(charge)).toBe(false);
    expect(lines(about("dash"))).toBe(false);
    const dizzy = run(about("dash"), (s) => s.mode === "dizzy", wallAfter, 10000).s;
    expect(lines(dizzy)).toBe(false);
  });

  it("the phase 3 cannon-then-dash move shows them on its dash too", () => {
    const wind = run(about("fireDash", 3), (s) => s.mode === "windup", () => sense({ arniDx: -240 }), 10000).s;
    expect(lines(wind)).toBe(true);
  });

  it("the wind-up calls out SPLIT DASH! (and the charge's doesn't)", () => {
    const said: string[] = [];
    const api = { say: (t: string) => void said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} };
    BOSS_VOICES.skyRex().onEvents(["dashWindup"], api as never);
    expect(said).toEqual(["SPLIT DASH!"]);
    BOSS_VOICES.skyRex().onEvents(["windup"], api as never);
    expect(said).toEqual(["SPLIT DASH!", "Here I come!"]);
  });
});

describe("Sky Rex: Captain Plantain's cannon, whipped back", () => {
  const fired = (phase: SkyRexPhase) => run(about("cannon", phase), (s) => s.mode === "pause" && s.step > about("cannon", phase).step, () => sense({ arniDx: -240, arniDy: -20 }), 10000);

  it("raises the cannon for Plantain's aim time (the telegraph), then fires", () => {
    const r = fired(2);
    expect(r.events.indexOf("aim")).toBeGreaterThanOrEqual(0);
    expect(r.events.indexOf("fire")).toBeGreaterThan(r.events.indexOf("aim"));
    const c = skyRexConfig(5);
    const aim = run(about("cannon", 2), (s) => s.mode === "aim", () => sense(), 2000);
    const toFire = run(aim.s, (s) => s.mode !== "aim", () => sense(), 3000);
    expect(toFire.ms).toBeGreaterThanOrEqual(c.aimMs / c.pace[2] - DT);
  });

  it("fires one ball at Arni in phase 2 and two in phase 3, at the borrowed speed", () => {
    const c = skyRexConfig(5);
    const p2 = fired(2).actions.filter((a) => a.kind === "cannon");
    const p3 = fired(3).actions.filter((a) => a.kind === "cannon");
    expect(p2).toHaveLength(c.volley[2]);
    expect(p3).toHaveLength(c.volley[3]);
    expect(c.volley[3]).toBeGreaterThan(c.volley[2]);
    for (const a of [...p2, ...p3]) {
      if (a.kind !== "cannon") throw new Error("a cannon shot");
      expect(a.speed).toBe(c.ballSpeed * c.pace[p2.indexOf(a) >= 0 ? 2 : 3]);
      expect(a.dx).toBe(-240);
    }
  });

  it("the cannon is never loaded in phase 1", () => {
    expect(skyRexConfig(5).volley[1]).toBe(0);
  });

  it("a whipped-back cannonball stuns him: open to a hit, no health lost", () => {
    for (const mode of ["pause", "aim", "windup", "charge", "dash", "jump"] as const) {
      const s: SkyRexState = { ...about("cannon", 2), mode, t: 50 };
      const out = B.hit(s, "reflect");
      expect(out.result, mode).toBe("hit");
      expect(out.state.mode, mode).toBe("dizzy");
      expect(out.state.hits, mode).toBe(s.hits);
      expect(B.hitsLeft(out.state)).toBe(B.hitsLeft(s));
      expect(B.vulnerable(out.state)).toBe(true);
    }
  });

  it("the stun lasts that phase's open window, then he recovers and carries on", () => {
    const stunned = B.hit({ ...about("cannon", 2), mode: "aim", t: 10 }, "reflect").state;
    const c = skyRexConfig(5);
    const r = run(stunned, (s) => s.mode !== "dizzy");
    expect(r.ms).toBeGreaterThanOrEqual(c.dizzyMs[1] - DT);
    expect(r.events).toContain("recover");
    expect(r.s.mode).toBe("pause");
  });

  it("a whipped ball does nothing while he is already open, hurt, in the intro or beaten", () => {
    const base = about("cannon", 2);
    for (const mode of ["dizzy", "hurt", "intro", "defeated"] as const) {
      expect(B.hit({ ...base, mode }, "reflect"), mode).toMatchObject({ result: "immune" });
    }
  });

  it("then a stomp or whip while he's stunned costs him a hit", () => {
    const stunned = B.hit({ ...about("cannon", 2), mode: "aim" }, "reflect").state;
    for (const how of ["stomp", "whip", "fire", "pound"] as const) {
      const out = B.hit(stunned, how);
      expect(out.result, how).toBe("hit");
      expect(out.state.hits).toBe(stunned.hits + 1);
    }
  });

  it("phase 3's both-together move fires, then dashes straight after", () => {
    const r = run(about("fireDash", 3), (s) => s.mode === "dash", () => sense({ arniDx: -300 }), 10000);
    expect(r.actions.filter((a) => a.kind === "cannon").length).toBe(skyRexConfig(5).volley[3]);
    expect(r.events.indexOf("fire")).toBeGreaterThanOrEqual(0);
    expect(r.events.indexOf("dash")).toBeGreaterThan(r.events.indexOf("fire"));
    // and it still ends dizzy at the wall
    const end = run(r.s, (s) => s.mode === "dizzy", wallAfter, 5000);
    expect(end.s.mode).toBe("dizzy");
  });
});

describe("Sky Rex: fairness review fixes", () => {
  it("every dash is capped at 900 px/s and winds up for at least 400 ms, at every difficulty and phase", () => {
    for (let d = 1; d <= 10; d++) {
      const c = skyRexConfig(d);
      for (const p of [1, 2, 3] as const) {
        expect(c.dashWindupMs / c.pace[p], `d${d} p${p}`).toBeGreaterThanOrEqual(400);
        const r = run({ ...about("dash", p, d) }, (s) => s.mode === "dizzy", wallAfter, 10000);
        expect(Math.max(...r.vx.map(Math.abs)), `d${d} p${p}`).toBeLessThanOrEqual(900);
        const firstMove = r.vx.findIndex((v) => v !== 0);
        expect(firstMove * DT, `d${d} p${p}`).toBeGreaterThanOrEqual(400 - DT);
      }
    }
  });

  it("a volley's balls are aimed inside Arni's body, so one can always be whipped back or hurt him", () => {
    const ARNI_H = 48;
    for (const d of [-500, -240, -100, 100, 240, 500]) {
      for (const phase of [2, 3] as const) {
        const r = run(about("cannon", phase), (s) => s.mode === "pause" && s.step > about("cannon", phase).step, () => sense({ arniDx: d, arniDy: 0 }), 10000);
        const shots = r.actions.filter((a) => a.kind === "cannon");
        expect(shots.length).toBe(skyRexConfig(5).volley[phase]);
        for (const a of shots) {
          if (a.kind !== "cannon") continue;
          expect(a.dx).toBe(d);
          expect(a.dy).toBeLessThanOrEqual(0);
          expect(a.dy).toBeGreaterThanOrEqual(-ARNI_H);
        }
      }
    }
  });

  it("each phase opens with its first scheduled move", () => {
    let s = { ...about("charge", 1), step: 3, mode: "dizzy" as const, t: 0 };
    const hpp = s.cfg.hitsPerPhase;
    s = { ...s, hits: hpp - 1 };
    const out = B.hit(s, "stomp").state;
    expect(out.phase).toBe(2);
    expect(out.step).toBe(0);
    // a hit that stays in the phase keeps its place
    const same = B.hit({ ...about("charge", 1), mode: "dizzy", step: 3 }, "stomp").state;
    expect(same.phase).toBe(1);
    expect(same.step).toBe(3);
    const r = run(out, (x) => x.mode !== "hurt" && x.mode !== "pause", () => sense());
    expect(r.s.move).toBe(moveAt(2, 0));
  });
});

describe("Sky Rex: being hit", () => {
  const dizzy = (phase: SkyRexPhase = 1): SkyRexState => ({ ...about("charge", phase), mode: "dizzy", t: 0 });

  it("is only open while dizzy; every other hit is shrugged off", () => {
    for (const mode of ["intro", "pause", "windup", "charge", "dash", "jump", "aim", "hurt"] as const) {
      for (const how of ["stomp", "whip", "fire", "pound"] as const) {
        expect(B.hit({ ...about("charge"), mode }, how).result, `${mode} ${how}`).toBe("immune");
      }
    }
    expect(B.vulnerable(dizzy())).toBe(true);
    expect(B.harmless(dizzy())).toBe(true);
  });

  it("a hit hurts him, hops him back, and then he carries on", () => {
    const out = B.hit(dizzy(), "stomp");
    expect(out.result).toBe("hit");
    expect(out.state.mode).toBe("hurt");
    expect(B.hitsLeft(out.state)).toBe(B.hitsLeft(dizzy()) - 1);
    const first = B.step(out.state, sense({ arniDx: -100 }), DT);
    expect(first.jump).toBeLessThan(0);
    expect(first.events).toContain("hop");
    expect(first.vx).toBeGreaterThan(0); // away from Arni, who is on his left
    const rest = run(first.state, (s) => s.mode !== "hurt");
    expect(rest.s.mode).toBe("pause");
    expect(B.harmless(first.state)).toBe(true);
  });

  it("moves on to the next phase after each phase's worth of hits, announcing it", () => {
    let s: SkyRexState = B.initial(3, {}) as SkyRexState;
    const hpp = s.cfg.hitsPerPhase;
    expect(hpp).toBe(2);
    const seen: number[] = [];
    const announced: string[] = [];
    for (let hit = 1; hit < 3 * hpp; hit++) {
      s = B.hit({ ...s, mode: "dizzy", t: 0 }, "stomp").state;
      seen.push(s.phase);
      const r = run(s, (x) => x.mode !== "hurt");
      announced.push(...r.events.filter((e) => e.indexOf("phase") === 0));
      s = r.s;
    }
    expect(seen).toEqual([1, 2, 2, 3, 3]);
    expect(announced).toEqual(["phase2", "phase3"]);
  });

  it("the last hit beats him", () => {
    let s: SkyRexState = B.initial(3, {}) as SkyRexState;
    const total = B.maxHits(s);
    let result = "";
    for (let i = 0; i < total; i++) {
      const out = B.hit({ ...s, mode: "dizzy", t: 0 }, "whip");
      s = out.state;
      result = out.result;
      if (i < total - 1) expect(B.defeated(s)).toBe(false);
    }
    expect(result).toBe("defeated");
    expect(B.defeated(s)).toBe(true);
    expect(B.hitsLeft(s)).toBe(0);
    expect(B.hit(s, "stomp").result).toBe("immune");
    expect(B.step(s, sense(), DT).vx).toBe(0);
  });

  it("each open window is long enough, and shorter in later phases", () => {
    const c = skyRexConfig(5);
    for (const p of [1, 2, 3] as const) {
      const r = run(dizzy(p), (s) => s.mode !== "dizzy");
      expect(r.ms, `phase ${p}`).toBeGreaterThanOrEqual(c.dizzyMs[p - 1] - DT);
      expect(r.ms).toBeLessThanOrEqual(c.dizzyMs[p - 1] + 2 * DT);
    }
    expect(c.dizzyMs[2]).toBeLessThan(c.dizzyMs[0]);
  });
});

describe("Sky Rex: a whole fight", () => {
  /**
   * A player who stomps him the moment he is open, and whips back any ball
   * (the second the cannon fires). Walls are where charges and dashes end.
   */
  function fight(difficulty: number, whipBack: boolean) {
    let s = B.initial(difficulty, {}) as SkyRexState;
    let ms = 0;
    const phases = new Set<number>();
    const moves: string[] = [];
    let pendingBall = 0;
    while (ms < 600000 && !B.defeated(s)) {
      const sn = wallAfter(s, ms);
      const out = B.step(s, sn, DT);
      if (out.actions.some((a) => a.kind === "cannon") && whipBack) pendingBall = 300;
      s = out.state;
      phases.add(s.phase);
      if (s.mode !== "pause" && (moves.length === 0 || moves[moves.length - 1] !== s.mode)) moves.push(s.mode);
      if (pendingBall > 0 && (pendingBall -= DT) <= 0) s = B.hit(s, "reflect").state;
      if (B.vulnerable(s) && s.t > 300) s = B.hit(s, "stomp").state;
      ms += DT;
    }
    return { s, ms, phases, moves };
  }

  it("is winnable at every difficulty with just stomps on the open windows", () => {
    for (let d = 1; d <= 10; d++) {
      const f = fight(d, false);
      expect(B.defeated(f.s), `difficulty ${d}`).toBe(true);
      expect([...f.phases].sort()).toEqual([1, 2, 3]);
    }
  });

  it("is winnable at every difficulty by whipping balls back as well", () => {
    for (let d = 1; d <= 10; d++) expect(B.defeated(fight(d, true).s), `difficulty ${d}`).toBe(true);
  });

  it("uses all of his moves over a fight", () => {
    const f = fight(5, false);
    for (const m of ["windup", "charge", "dash", "jump", "aim"]) expect(f.moves, m).toContain(m);
  });

  it("never takes longer than a few minutes of play", () => {
    for (const d of [1, 5, 10]) expect(fight(d, false).ms, `difficulty ${d}`).toBeLessThan(180000);
  });
});

describe("Sky Rex: how the arena runtime sees him", () => {
  it("is a boss in the framework, kept in the arena, with cannonballs", () => {
    const i = BOSSES.skyRex(7, {});
    expect(i.id).toBe("skyRex");
    expect(i.staysInArena).toBe(true);
    expect(i.cannonballs).toBe(true);
    expect(i.width).toBe(SKY_REX.size.width);
    expect(i.height).toBe(SKY_REX.size.height);
    expect(i.defeatedTexture).toBe(SKY_REX_ART.defeated);
    expect(i.waitingForGuards()).toBe(false);
    expect(i.parts()).toEqual([]);
    expect(bossName("skyRex")).toBe("SKY REX");
  });

  it("only Plantain and Sky Rex use cannonballs; Rex and the rest are as they were", () => {
    expect(BOSSES.plantain(5, {}).cannonballs).toBe(true);
    expect(BOSSES.rex(3, {}).cannonballs).toBe(false);
    expect(BOSSES.bananaSplit(6, {}).cannonballs).toBe(false);
    expect(BOSSES.goatKing(8, { throne: true }).cannonballs).toBe(false);
  });

  it("the instance plays the fight (a stomp when open hits, otherwise it's shrugged off)", () => {
    const i = BOSSES.skyRex(3, {});
    expect(i.hit("stomp")).toBe("immune");
    expect(i.mode()).toBe("intro");
    expect(i.texture()).toBe(SKY_REX_ART.idle);
  });

  it("wears a texture for what he is doing", () => {
    const t = (mode: SkyRexState["mode"]) => B.texture({ ...about("charge"), mode });
    expect(t("pause")).toBe(SKY_REX_ART.idle);
    expect(t("intro")).toBe(SKY_REX_ART.idle);
    expect(t("jump")).toBe(SKY_REX_ART.idle);
    expect(t("windup")).toBe(SKY_REX_ART.dash);
    expect(t("charge")).toBe(SKY_REX_ART.dash);
    expect(t("dash")).toBe(SKY_REX_ART.dash);
    expect(t("aim")).toBe(SKY_REX_ART.fire);
    expect(t("dizzy")).toBe(SKY_REX_ART.dizzy);
    expect(t("hurt")).toBe(SKY_REX_ART.hurt);
  });

  it("is the game's final boss (the hook the ending reads), with his own words and picture", () => {
    expect(FINAL_BOSS).toBe("skyRex");
    expect(BOSS_INFO.skyRex.name).toBe("SKY REX");
    expect(BOSS_INFO.skyRex.title).toBe("Sky Rex");
    expect(BOSS_INFO.skyRex.victoryArt.texture).toBe(SKY_REX_ART.defeated);
    expect(victoryText({ goal: "boss", finale: false, boss: "skyRex" })).toMatchObject({ title: "You beat Sky Rex!", goalTrophy: "Beat Sky Rex", art: { texture: SKY_REX_ART.defeated } });
  });

  it("plays the final-boss tune (Milestone 7, PR G), in the jukebox and in his voice", () => {
    expect(BOSS_SONGS.skyRex).toBe(FINAL_BOSS_SONG);
    expect(BOSS_SONGS.skyRex).toBe("finalBoss");
    expect(BOSS_VOICES.skyRex().music).toBe(FINAL_BOSS_SONG);
  });
});

describe("Sky Rex's voice", () => {
  it("has its own sounds and goat bleats for them", () => {
    const v = BOSS_VOICES.skyRex();
    for (const id of [v.hitSound, v.defeatSound, "skyRexDash" as const]) {
      expect(SFX[id], id).toBeDefined();
    }
    expect(BLEAT_VOICE.skyRexDash).toBeDefined();
    expect(BLEAT_VOICE.skyRexHit).toBeDefined();
    expect(v.defeatLine.length).toBeGreaterThan(0);
  });

  it("says a one-line taunt and plays a sound for each of his moments, and handles every event he can send", () => {
    const said: string[] = [];
    const played: string[] = [];
    const api = {
      say: (t: string) => void said.push(t),
      play: (id: string) => void played.push(id),
      shake: () => {},
      dust: () => {},
      wobble: () => {},
    };
    const v = BOSS_VOICES.skyRex();
    const r = run(B.initial(5, {}) as SkyRexState, () => false, wallAfter, 90000);
    // phase 3 has the cannon and the both-together move
    const later = run(about("cannon", 3), () => false, wallAfter, 30000);
    const all = new Set([...r.events, ...later.events]);
    for (const e of ["taunt", "jump", "land", "windup", "dashWindup", "charge", "slam", "dash", "crash", "aim", "fire", "dizzy", "recover"]) expect(all.has(e), e).toBe(true);
    v.onEvents([...all], api as never);
    for (const line of said) {
      expect(line.indexOf("\n"), line).toBe(-1);
      expect(line.length, line).toBeLessThanOrEqual(30);
    }
    expect(said.length).toBeGreaterThan(3);
    expect(played).toContain("skyRexDash");
    expect(played).toContain("cannon");
  });

  it("calls out the whipped-back ball and the phases", () => {
    const said: string[] = [];
    const api = { say: (t: string) => void said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} };
    const v = BOSS_VOICES.skyRex();
    v.onHit(3, api as never, "reflect");
    v.onEvents(["phase2"], api as never);
    v.onEvents(["phase3"], api as never);
    expect(said).toHaveLength(3);
    expect(new Set(said).size).toBe(3);
  });
});

describe("the Sky Rex sandbox (?level=skyrex)", () => {
  const level = parseLevel(SKYREX_TEST_LEVEL);
  const arena = findArena(level)!;

  it("is a preview-only sandbox route", () => {
    expect(DEV_SANDBOXES).toContain("skyrex");
    expect(PREVIEW_SANDBOXES).toContain("skyrex");
  });

  it("is a boss level with a checkpoint on the way and a gate into the arena", () => {
    expect(levelGoal(level)).toBe("boss");
    expect(arena).not.toBeNull();
    expect(level.spawns.some((s) => s.kind === "checkpoint")).toBe(true);
    expect(arena.gateTx).toBeGreaterThan(level.playerStart.tx);
    for (const s of level.spawns.filter((x) => x.kind === "checkpoint")) expect(s.tx).toBeLessThan(arena.gateTx);
  });

  it("has a deck wide enough to dodge a dash on, with ledges above Sky Rex's head to jump onto", () => {
    expect(arena.rightTx - arena.leftTx).toBeGreaterThanOrEqual(20);
    const rises: number[] = [];
    for (let ty = 0; ty < arena.floorTy; ty++) for (let tx = arena.leftTx; tx <= arena.rightTx; tx++) if (level.tiles[ty][tx] === "branch") rises.push(arena.floorTy + 1 - ty);
    // the ledges' tops are above the boss's head (his body is SKY_REX.size.height tall); the rest are low steps up to them
    const ledges = rises.filter((r) => r * TILE_SIZE > SKY_REX.size.height);
    expect(ledges.length).toBeGreaterThanOrEqual(8);
    for (const r of rises.filter((x) => x * TILE_SIZE <= SKY_REX.size.height)) expect(r).toBeLessThanOrEqual(2);
    // the floor is solid wall to wall
    for (let tx = arena.leftTx; tx <= arena.rightTx; tx++) expect(isSolidTile(level, tx, arena.floorTy + 1), `floor ${tx}`).toBe(true);
  });

  it("is all reachable, ledges included", () => {
    expect(unreachableThings(level, jumpReach())).toEqual([]);
    expect(abilitiesInReach(level, jumpReach()).size).toBe(0);
  });

  it("isn't one of the live levels, and adds none to them (only Rex's Airship, w5-5, has him)", () => {
    expect(LEVELS.slice(0, LIVE_LEVEL_COUNT).every((l) => l.boss === undefined || l.boss === "rex")).toBe(true);
    expect(LEVELS.filter((l) => l.boss === "skyRex").map((l) => l.id)).toEqual(["w5-5"]);
  });
});

describe("live equivalence: Rex and the other bosses are unchanged", () => {
  it("Plantain still gets cannonballs through the new flag; Rex and the others don't", () => {
    const flags = (["rex", "bananaSplit", "goatKing", "plantain", "skyRex"] as const).map((id) => [id, BOSSES[id](5, {}).cannonballs]);
    expect(flags).toEqual([["rex", false], ["bananaSplit", false], ["goatKing", false], ["plantain", true], ["skyRex", true]]);
  });

  it("the live ladder keeps Rex, and every runtime flag for the older bosses is as it was", () => {
    const rex = BOSSES.rex(3, {});
    expect([rex.staysInArena, rex.cannonballs, rex.width, rex.height, rex.artScale]).toEqual([false, false, 104, 140, 1]);
    expect(BOSS_SONGS.rex).toBe("boss");
    expect(bossName("rex")).toBe("REX");
    expect(LEVELS.slice(0, LIVE_LEVEL_COUNT)).toHaveLength(LIVE_LEVEL_COUNT);
  });
});
