import { describe, it, expect } from "vitest";
import { GOAT_KING, goatKingConfig, KING, type KingState } from "../../lib/arni/goatKing.js";
import { BOSSES, BOSS_HIT_INSET, bossName, type BossAction, type BossSense } from "../../lib/arni/bossDef.js";
import { KEEP_ART, keepAssetList } from "../../lib/arni/keepArt.js";
import { FAINTED, newRings, ringReach, SCREAM, stepRing } from "../../lib/arni/goats.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { applyShove, initialPlayer } from "../../lib/arni/player.js";

const G = GOAT_KING;
const D = 8;
const cfg = goatKingConfig(D);

/** Arni to the King's left; two fainters already about, no kids. */
const sense = (over: Partial<BossSense> = {}): BossSense => ({
  arniDx: -400,
  arniDy: 0,
  wallAhead: false,
  grounded: true,
  obstacleAhead: false,
  minions: { fainter: 2, kid: 0 },
  homeDx: 0,
  ...over,
});

interface Run {
  s: KingState;
  events: string[];
  actions: BossAction[];
  vx: number[];
}

function run(s: KingState, ms: number, sn: BossSense | ((s: KingState) => BossSense) = sense()): Run {
  const events: string[] = [];
  const actions: BossAction[] = [];
  const vx: number[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = G.step(s, typeof sn === "function" ? sn(s) : sn, 16);
    s = out.state;
    events.push(...out.events);
    actions.push(...out.actions);
    vx.push(out.vx);
  }
  return { s, events, actions, vx };
}

/** Step until the mode is `mode` (or fail). */
function until(s: KingState, mode: string, sn: BossSense | ((s: KingState) => BossSense) = sense(), maxMs = 30000): Run {
  const events: string[] = [];
  const actions: BossAction[] = [];
  const vx: number[] = [];
  for (let t = 0; t < maxMs; t += 16) {
    if (G.mode(s) === mode) return { s, events, actions, vx };
    const out = G.step(s, typeof sn === "function" ? sn(s) : sn, 16);
    s = out.state;
    events.push(...out.events);
    actions.push(...out.actions);
    vx.push(out.vx);
  }
  throw new Error(`never reached ${mode} (stuck in ${G.mode(s)})`);
}

const summons = (acts: BossAction[], enemy: string) =>
  acts.filter((a): a is Extract<BossAction, { kind: "summon" }> => a.kind === "summon" && a.enemy === enemy);

/** Off the throne and into phase 1. */
const fighting = () => until(G.initial(D, {}), "paw").s;

/** Charge into the wall: dizzy. */
function dizzyAtWall(s: KingState): KingState {
  s = until(s, "charge").s;
  return G.step(s, sense({ wallAhead: true }), 16).state;
}

/** Land both crown stomps of the current phase (hurt → next phase's opening move). */
function beatPhase1(s: KingState): KingState {
  for (let i = 0; i < 2; i++) {
    s = dizzyAtWall(until(s, "paw").s);
    s = G.hit(s, "stomp").state;
  }
  return s;
}

/** Phase 2: scream until he's out of breath. */
function outOfBreath(s: KingState): KingState {
  return until(s, "breath").s;
}

describe("the Goat King: who he is", () => {
  it("is a known boss with his own name, art and music-ready voice", () => {
    expect(BOSSES.goatKing).toBeDefined();
    expect(bossName("goatKing")).toBe("GOAT KING");
    const keys = keepAssetList().map((a) => a.key);
    expect(keys).toContain(G.defeatedTexture);
    for (const k of [KEEP_ART.goatKing, KEEP_ART.goatKingCharge, KEEP_ART.goatKingDizzy, KEEP_ART.goatKingSeated]) expect(keys).toContain(k);
    expect(G.throne?.texture).toBe(KEEP_ART.goatThrone);
  });

  it("has 3 phases of 2 crown hits each", () => {
    const s = G.initial(D, { throne: true });
    expect(G.maxHits(s)).toBe(6);
    expect(G.hitsLeft(s)).toBe(6);
  });

  it("is about 3 tiles tall: his crown is just out of a normal jump's reach, but easy from a fainted goat's back or a charged jump", () => {
    const g = TUNING.gravity;
    const rise = (v: number) => (v * v) / (2 * g);
    // Arni's feet must get within the stomp tolerance of the top of the King's hitbox.
    const crown = G.height - BOSS_HIT_INSET.top - TUNING.stompTolerance;
    const charged = TUNING.jumpVelocity + FAINTED.chargeFraction * (TUNING.chargedJumpVelocity - TUNING.jumpVelocity);
    expect(rise(TUNING.jumpVelocity)).toBeLessThan(crown - 10);
    expect(FAINTED.stepPx + rise(TUNING.jumpVelocity)).toBeGreaterThan(crown + 20);
    expect(rise(charged)).toBeGreaterThan(crown + 20);
    // His art is scaled to his body, so the crown on screen sits about where the hitbox ends.
    expect(G.artScale).toBeGreaterThan(1);
    expect(Math.abs(192 * (G.artScale ?? 1) - G.height)).toBeLessThan(24);
  });
});

describe("the Goat King: the throne", () => {
  it("sits on his throne (seated art, harmless, no attacks) until the gate shuts", () => {
    const r = run(G.initial(D, { throne: true }), 6000);
    expect(G.mode(r.s)).toBe("throne");
    expect(G.waitingForGuards(r.s)).toBe(true);
    expect(G.texture(r.s)).toBe(KEEP_ART.goatKingSeated);
    expect(G.harmless(r.s)).toBe(true);
    expect(r.actions).toEqual([]);
    expect(r.vx.every((v) => v === 0)).toBe(true);
  });

  it("stands up when the fight starts, stamps, and two fainters drop in from the throne", () => {
    const up = G.guardsBeaten(G.initial(D, { throne: true }));
    expect(G.waitingForGuards(up)).toBe(false);
    const r = until(up, "paw", sense({ minions: { fainter: 0, kid: 0 } }));
    expect(r.events).toContain("rise");
    expect(r.events).toContain("stamp");
    const f = summons(r.actions, "fainter");
    expect(f.length).toBeGreaterThan(0);
    expect(f[0].count).toBe(2);
    expect(f[0].at).toBe("throne");
  });
});

describe("the Goat King: phase 1, The Charge", () => {
  it("paws (the tell), then charges the length of the arena", () => {
    let s = fighting();
    expect(G.texture(s)).toBe(KEEP_ART.goatKingCharge);
    expect(G.harmless(s)).toBe(true); // the paw is a warning, not an attack
    const r = until(s, "charge");
    expect(r.events).toContain("charge");
    s = r.s;
    const out = G.step(s, sense(), 16);
    expect(out.vx).toBe(-cfg.chargeSpeed);
    expect(G.harmless(out.state)).toBe(false);
    expect(G.vulnerable(out.state)).toBe(false);
    expect(G.hit(out.state, "stomp").result).toBe("immune");
  });

  it("crashes into the arena wall and is dizzy for about 2.4 s", () => {
    let s = until(fighting(), "charge").s;
    const out = G.step(s, sense({ wallAhead: true }), 16);
    expect(out.events).toContain("crash");
    s = out.state;
    expect(G.mode(s)).toBe("dizzy");
    expect(G.vulnerable(s)).toBe(true);
    expect(G.harmless(s)).toBe(true);
    expect(G.texture(s)).toBe(KEEP_ART.goatKingDizzy);
    expect(cfg.dizzyMs).toBeGreaterThanOrEqual(2000);
    expect(cfg.dizzyMs).toBeLessThanOrEqual(2800);
    expect(G.mode(run(s, cfg.dizzyMs - 100).s)).toBe("dizzy");
    expect(G.mode(run(s, cfg.dizzyMs + 100).s)).not.toBe("dizzy");
  });

  it("is stopped early by a fainted goat in his path (rule (b), like a ram), right next to a perfect step", () => {
    const s = until(fighting(), "charge").s;
    const out = G.step(s, sense({ obstacleAhead: true }), 16);
    expect(G.mode(out.state)).toBe("dizzy");
    expect(out.events).toContain("goatCrash");
    expect(out.vx).toBe(0);
  });

  it("barges through standing fainters while charging (they're knocked aside, not crashed into)", () => {
    const s = until(fighting(), "charge").s;
    const out = G.step(s, sense(), 16);
    expect(out.actions.some((a) => a.kind === "barge")).toBe(true);
    expect(G.mode(out.state)).toBe("charge");
  });

  it("stamps and calls 2 more fainters after each hit", () => {
    let s = dizzyAtWall(fighting());
    s = G.hit(s, "stomp").state;
    expect(G.mode(s)).toBe("hurt");
    const r = until(s, "paw", sense({ minions: { fainter: 2, kid: 0 } }));
    expect(r.events).toContain("stamp");
    expect(summons(r.actions, "fainter").map((a) => a.count)).toEqual([2]);
  });
});

describe("the Goat King: hit rules", () => {
  it("is hurt only by a stomp on the crown, and only while dizzy or out of breath", () => {
    const dizzy = dizzyAtWall(fighting());
    for (const how of ["whip", "fire", "pound"] as const) expect(G.hit(dizzy, how).result).toBe("immune");
    expect(G.hit(dizzy, "stomp").result).toBe("hit");
    expect(G.hit(fighting(), "stomp").result).toBe("immune");
  });

  it("takes 2 crown hits per phase: 6 in all, then he's beaten", () => {
    let s = fighting();
    expect(s.phase).toBe(1);
    s = beatPhase1(s);
    expect(s.phase).toBe(2);
    expect(G.hitsLeft(s)).toBe(4);
    for (let i = 0; i < 2; i++) s = G.hit(outOfBreath(s), "stomp").state;
    expect(s.phase).toBe(3);
    expect(G.hitsLeft(s)).toBe(2);
    s = G.hit(dizzyAtWall(until(s, "paw").s), "stomp").state;
    const last = G.hit(dizzyAtWall(until(s, "paw").s), "stomp");
    expect(last.result).toBe("defeated");
    expect(G.defeated(last.state)).toBe(true);
    expect(G.hitsLeft(last.state)).toBe(0);
  });

  it("can't be hit twice off one stomp (hurt is not open)", () => {
    const hurt = G.hit(dizzyAtWall(fighting()), "stomp").state;
    expect(G.vulnerable(hurt)).toBe(false);
    expect(G.hit(hurt, "stomp").result).toBe("immune");
    expect(G.harmless(hurt)).toBe(true);
  });
});

describe("the Goat King: phase 2, The Scream", () => {
  const phase2 = () => beatPhase1(fighting());

  it("walks back to his throne dais first", () => {
    const s = phase2();
    const r = run(until(s, "toDais", sense({ homeDx: 600 })).s, 200, sense({ homeDx: 600 }));
    expect(r.vx.some((v) => v > 0)).toBe(true);
    // Once home, he winds up a scream.
    expect(G.mode(until(r.s, "screamWindup", sense({ homeDx: 0 })).s)).toBe("screamWindup");
  });

  it("screams big rings across the arena that push hard but never hurt, and startle every fainter", () => {
    const r = until(phase2(), "scream");
    const out = G.step(r.s, sense(), 16);
    const all = r.actions.concat(out.actions);
    const scream = all.filter((a): a is Extract<BossAction, { kind: "scream" }> => a.kind === "scream");
    expect(scream).toHaveLength(1);
    expect(scream[0].power).toBeGreaterThan(1);
    expect(scream[0].reachTiles).toBeGreaterThanOrEqual(14);
    expect(scream[0].startleAll).toBe(true);
    expect(G.harmless(r.s)).toBe(true);
  });

  it("calls a kid herd of 4–6 between screams, never more than 6 kids at once", () => {
    const r = until(until(phase2(), "scream").s, "screamWindup", sense({ minions: { fainter: 2, kid: 0 } }));
    const kids = summons(r.actions, "kid");
    expect(kids).toHaveLength(1);
    expect(kids[0].count).toBeGreaterThanOrEqual(4);
    expect(kids[0].count).toBeLessThanOrEqual(6);
    expect(kids[0].at).toBe("right");
    // Four kids still about: only 2 more come.
    const more = summons(until(until(phase2(), "scream").s, "screamWindup", sense({ minions: { fainter: 2, kid: 4 } })).actions, "kid");
    expect(more.map((a) => a.count)).toEqual([2]);
    // A full herd already: none come.
    const none = summons(until(until(phase2(), "scream").s, "screamWindup", sense({ minions: { fainter: 2, kid: 6 } })).actions, "kid");
    expect(none).toEqual([]);
  });

  it("is out of breath (head down, open) after every second scream", () => {
    let s = phase2();
    const r1 = until(s, "scream");
    s = until(r1.s, "screamWindup").s; // first scream: no break
    const r2 = until(s, "breath");
    expect(r2.events.filter((e) => e === "scream")).toHaveLength(1);
    expect(r2.events).toContain("breath");
    s = r2.s;
    expect(G.vulnerable(s)).toBe(true);
    expect(G.harmless(s)).toBe(true);
    expect(G.texture(s)).toBe(KEEP_ART.goatKingDizzy);
    expect(cfg.breathMs).toBeGreaterThanOrEqual(2000);
    expect(G.mode(run(s, cfg.breathMs + 100).s)).not.toBe("breath");
  });

  it("summons his fainters onto the scaffolds and the floor", () => {
    const r = until(phase2(), "screamWindup", sense({ minions: { fainter: 0, kid: 0 } }));
    expect(summons(r.actions, "fainter").some((a) => a.at === "scaffolds")).toBe(true);
  });
});

describe("the Goat King: phase 3, The King's Rage", () => {
  const phase3 = () => {
    let s = beatPhase1(fighting());
    for (let i = 0; i < 2; i++) s = G.hit(outOfBreath(s), "stomp").state;
    return s;
  };

  it("lines his fainters up in a row across the floor", () => {
    const r = run(phase3(), 3000, sense({ minions: { fainter: 0, kid: 0 } }));
    expect(summons(r.actions, "fainter").some((a) => a.at === "row")).toBe(true);
  });

  it("mixes charge, scream and herd, all three in every round, with shorter tells", () => {
    const r = run(phase3(), 40000, (s) => sense({ wallAhead: G.mode(s) === "charge" }));
    for (const e of ["charge", "scream", "herd"]) expect(r.events).toContain(e);
    expect(cfg.rage.tell).toBeLessThan(1);
  });

  it("charges faster than in phase 1", () => {
    const s = until(phase3(), "charge", (x) => sense({ wallAhead: G.mode(x) === "charge" && false })).s;
    const out = G.step(s, sense(), 16);
    expect(Math.abs(out.vx)).toBeGreaterThan(cfg.chargeSpeed);
  });
});

describe("the Goat King: fairness", () => {
  it("resummons whenever fewer than 2 fainters are left in the arena", () => {
    for (const mid of [fighting(), until(beatPhase1(fighting()), "screamWindup").s]) {
      const f = summons(run(mid, 2500, sense({ minions: { fainter: 1, kid: 0 } })).actions, "fainter");
      expect(f.length).toBeGreaterThan(0);
      expect(f.every((a) => a.count === 1)).toBe(true);
    }
  });

  it("doesn't summon past the cap of fainters", () => {
    let s = dizzyAtWall(fighting());
    s = G.hit(s, "stomp").state;
    const r = until(s, "paw", sense({ minions: { fainter: KING.fainterCap, kid: 0 } }));
    expect(summons(r.actions, "fainter")).toEqual([]);
  });

  it("never summons on the throne, nor once beaten", () => {
    expect(run(G.initial(D, { throne: true }), 3000, sense({ minions: { fainter: 0, kid: 0 } })).actions).toEqual([]);
    let s = fighting();
    s = beatPhase1(s);
    for (let i = 0; i < 2; i++) s = G.hit(outOfBreath(s), "stomp").state;
    s = G.hit(dizzyAtWall(until(s, "paw").s), "stomp").state;
    s = G.hit(dizzyAtWall(until(s, "paw").s), "stomp").state;
    expect(run(s, 3000, sense({ minions: { fainter: 0, kid: 0 } })).actions).toEqual([]);
  });

  it("is only dangerous to touch mid-charge", () => {
    const seen: Record<string, boolean> = {};
    let s = run(beatPhase1(fighting()), 20000).s;
    for (let i = 0; i < 2000; i++) {
      const out = G.step(s, sense({ wallAhead: G.mode(s) === "charge" }), 16);
      s = out.state;
      seen[G.mode(s)] = seen[G.mode(s)] || !G.harmless(s);
    }
    for (const m of Object.keys(seen)) if (m !== "charge") expect(seen[m], m).toBe(false);
  });
});

describe("a scream's shove", () => {
  it("the King's rings reach across the arena and carry their power; a Screamer's are unchanged", () => {
    const big = newRings(0, 0, { maxRadius: 16 * 64, power: 1.6, speed: SCREAM.ringSpeed * 1.6 });
    let r = big[0];
    for (let i = 0; i < 400 && !r.done; i++) r = stepRing(r, 16);
    expect(r.radius).toBe(16 * 64);
    expect(ringReach(r)).toBe(16 * 64);
    expect(r.power).toBe(1.6);
    const small = newRings(0, 0)[0];
    expect(ringReach(small)).toBe(SCREAM.ringMaxRadius);
    expect(small.power).toBeUndefined();
  });

  it("can push harder than a Screamer's (power), and crouching still braces", () => {
    const p = { ...initialPlayer(), grounded: false };
    expect(Math.abs(applyShove(p, 1, 1.6).vx)).toBeGreaterThan(Math.abs(applyShove(p, 1).vx));
    const crouched = { ...initialPlayer(), grounded: true, pose: "crouch" as const };
    expect(Math.abs(applyShove(crouched, 1, 1.6).vx)).toBeLessThan(Math.abs(applyShove(p, 1).vx));
  });
});
