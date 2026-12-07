import { describe, it, expect } from "vitest";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";
import { countsAsFoe, enemyMaxHp, isEnemyKind } from "../../lib/arni/combat.js";
import { AI, aiStartle, initialAi, stepAi, type AiOutput, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import {
  contactHurts,
  contactKnock,
  FAINTED,
  faintedRect,
  fainterWaking,
  goatArmored,
  goatTexture,
  kidHopPhase,
  newRings,
  ringPush,
  SCREAM,
  startledByLanding,
  stepRing,
  type Ring,
} from "../../lib/arni/goats.js";
import { KEEP_ART } from "../../lib/arni/keepArt.js";
import { applyHurt, applyShove, initialPlayer } from "../../lib/arni/player.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { GOATS_TEST_LEVEL } from "../../lib/arni/level/levels/goatsTestLevel.js";

const sense = (over: Partial<AiSense> = {}): AiSense => ({
  grounded: true,
  wallAhead: false,
  wallBehind: false,
  groundAhead: true,
  arniDx: 2000,
  arniDy: 0,
  ...over,
});

/** Step the AI for `ms`, collecting every output. */
function run(s0: AiState, sn: AiSense | ((s: AiState) => AiSense), ms: number): { s: AiState; outs: AiOutput[] } {
  let s = s0;
  const outs: AiOutput[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = stepAi(s, typeof sn === "function" ? sn(s) : sn, 16, () => 0.99);
    s = out.state;
    outs.push(out);
  }
  return { s, outs };
}
const events = (outs: AiOutput[]) => outs.reduce<string[]>((a, o) => a.concat(o.events), []);

describe("Goat Keep enemies in the legend", () => {
  it("B is the Billy Ram, Y the Screamer, Z the fainting goat and j a kid goat", () => {
    expect(SPAWN_CHARS.B).toBe("billyRam");
    expect(SPAWN_CHARS.Y).toBe("screamer");
    expect(SPAWN_CHARS.Z).toBe("fainter");
    expect(SPAWN_CHARS.j).toBe("kid");
    for (const k of ["billyRam", "screamer", "fainter", "kid"] as const) expect(isEnemyKind(k), k).toBe(true);
  });

  it("the Billy Ram takes two hits; Screamers and kids one", () => {
    expect(enemyMaxHp("billyRam")).toBe(2);
    expect(enemyMaxHp("screamer")).toBe(1);
    expect(enemyMaxHp("kid")).toBe(1);
  });

  it("the fainting goat is a puzzle prop, not a foe: it never counts toward 'beat them all'", () => {
    expect(countsAsFoe("fainter")).toBe(false);
    for (const k of ["billyRam", "screamer", "kid", "bunchling", "frostling"] as const) expect(countsAsFoe(k), k).toBe(true);
  });

  it("goats face left like the bananas, so each pose has its own Keep texture", () => {
    expect(goatTexture("billyRam", "walk", false)).toBe(KEEP_ART.billyRam);
    expect(goatTexture("billyRam", "paw", false)).toBe(KEEP_ART.billyRamPaw);
    expect(goatTexture("billyRam", "charge", false)).toBe(KEEP_ART.billyRamCharge);
    expect(goatTexture("billyRam", "stunned", false)).toBe(KEEP_ART.billyRamStunned);
    expect(goatTexture("screamer", "sleep", false)).toBe(KEEP_ART.screamer);
    expect(goatTexture("screamer", "scream", false)).toBe(KEEP_ART.screamerScream);
    expect(goatTexture("fainter", "walk", false)).toBe(KEEP_ART.fainter);
    expect(goatTexture("fainter", "fainted", false)).toBe(KEEP_ART.fainterStiff);
    expect(goatTexture("kid", "walk", false)).toBe(KEEP_ART.kid);
    expect(goatTexture("kid", "walk", true)).toBe(KEEP_ART.kidHop);
    expect(goatTexture("bunchling", "walk", false)).toBeNull();
  });
});

describe("Billy Ram", () => {
  const ahead = sense({ arniDx: -5 * T });

  it("walks slowly until he sees Arni ahead, then paws the ground (standing still) as a warning", () => {
    const walking = run(initialAi("billyRam", -1), sense(), 500);
    expect(Math.abs(walking.outs[walking.outs.length - 1].vx)).toBeLessThanOrEqual(AI.billyRam.walkSpeed);
    const first = stepAi(initialAi("billyRam", -1), ahead, 16);
    expect(first.events).toContain("paw");
    expect(first.state.mode).toBe("paw");
    const pawing = run(first.state, ahead, AI.billyRam.pawMs - 50);
    expect(pawing.outs.every((o) => o.vx === 0)).toBe(true);
    expect(AI.billyRam.pawMs).toBeGreaterThanOrEqual(600);
    expect(AI.billyRam.pawMs).toBeLessThanOrEqual(800);
  });

  it("doesn't notice Arni behind him", () => {
    expect(stepAi(initialAi("billyRam", -1), sense({ arniDx: 3 * T }), 16).state.mode).toBe("walk");
  });

  it("then charges fast along the floor, and keeps going even if Arni jumps over", () => {
    const charging = run(initialAi("billyRam", -1), (s) => (s.mode === "walk" ? ahead : sense({ arniDx: 3 * T })), AI.billyRam.pawMs + 300);
    expect(events(charging.outs)).toContain("charge");
    expect(charging.s.mode).toBe("charge");
    expect(charging.outs[charging.outs.length - 1].vx).toBe(-AI.billyRam.chargeSpeed);
    expect(AI.billyRam.chargeSpeed).toBeGreaterThan(TUNING.runSpeed);
  });

  it("is stunned when he rams a wall, standing still for a while, then walks again", () => {
    const charging = run(initialAi("billyRam", -1), ahead, AI.billyRam.pawMs + 100).s;
    const hit = stepAi(charging, sense({ wallAhead: true }), 16);
    expect(hit.events).toContain("stun");
    expect(hit.state.mode).toBe("stunned");
    const dazed = run(hit.state, sense({ wallAhead: true }), AI.billyRam.stunMs - 50);
    expect(dazed.outs.every((o) => o.vx === 0)).toBe(true);
    expect(dazed.s.mode).toBe("stunned");
    expect(run(dazed.s, sense(), 200).s.mode).toBe("walk");
  });

  it("charges right off a ledge (lure him into a pit), and keeps charging as he falls", () => {
    const charging = run(initialAi("billyRam", -1), ahead, AI.billyRam.pawMs + 100).s;
    const edge = stepAi(charging, sense({ groundAhead: false }), 16);
    expect(edge.events).not.toContain("skid");
    expect(edge.state.mode).toBe("charge");
    expect(edge.vx).toBe(-AI.billyRam.chargeSpeed);
    const falling = run(edge.state, sense({ grounded: false, groundAhead: false }), 300);
    expect(falling.s.mode).toBe("charge");
    expect(falling.outs.every((o) => o.vx === -AI.billyRam.chargeSpeed)).toBe(true);
  });

  it("a charge that meets no wall runs out of steam: he skids to a stop (not stunned) and walks again", () => {
    const charging = run(initialAi("billyRam", -1), ahead, AI.billyRam.pawMs + 100).s;
    const spent = run(charging, sense(), AI.billyRam.chargeMaxMs);
    expect(events(spent.outs)).toContain("skid");
    expect(events(spent.outs)).not.toContain("stun");
    expect(run(spent.s, sense(), AI.billyRam.skidMs + 100).s.mode).toBe("walk");
  });

  it("only a stunned ram can be hurt; his horns shrug off stomps and whips otherwise", () => {
    for (const mode of ["walk", "paw", "charge", "skid"] as const) expect(goatArmored("billyRam", mode), mode).toBe(true);
    expect(goatArmored("billyRam", "stunned")).toBe(false);
    expect(goatArmored("kid", "walk")).toBe(false);
  });

  it("a charging ram knocks Arni back much harder than a normal hit; a dazed one doesn't hurt at all", () => {
    expect(contactKnock("billyRam", "charge")).toBeGreaterThanOrEqual(2);
    expect(contactKnock("billyRam", "walk")).toBe(1);
    expect(contactKnock("bunchling", "walk")).toBe(1);
    expect(contactHurts("billyRam", "charge")).toBe(true);
    expect(contactHurts("billyRam", "stunned")).toBe(false);
    const hard = applyHurt(initialPlayer(), 1, contactKnock("billyRam", "charge"));
    const soft = applyHurt(initialPlayer(), 1);
    expect(Math.abs(hard.vx)).toBeGreaterThanOrEqual(2 * Math.abs(soft.vx));
    expect(hard.vy).toBeLessThanOrEqual(soft.vy);
  });
});

describe("Screamer", () => {
  const near = sense({ arniDx: -3 * T });

  it("stands its ground and doesn't notice Arni far away", () => {
    const { outs } = run(initialAi("screamer", -1), sense(), 3000);
    expect(outs.every((o) => o.vx === 0)).toBe(true);
    expect(events(outs)).not.toContain("scream");
  });

  it("when Arni comes near it winds up, then screams, on its own rhythm", () => {
    const { outs } = run(initialAi("screamer", 1), near, 6000);
    const ev = events(outs);
    expect(ev[0]).toBe("spotted");
    expect(ev.filter((e) => e === "scream").length).toBeGreaterThanOrEqual(2);
    // The first scream comes only after the wind-up.
    const firstScream = outs.findIndex((o) => o.events.indexOf("scream") >= 0);
    expect(firstScream * 16).toBeGreaterThanOrEqual(AI.screamer.windupMs - 16);
    expect(outs.every((o) => o.vx === 0)).toBe(true);
    // It turns to face Arni.
    expect(outs[outs.length - 1].state.facing).toBe(-1);
  });

  it("screams fill out a rhythm like Snowpeel's throws, not every frame", () => {
    const { outs } = run(initialAi("screamer", -1), near, 10000);
    const screams = events(outs).filter((e) => e === "scream").length;
    expect(screams).toBeLessThanOrEqual(Math.ceil(10000 / AI.screamer.screamEveryMs) + 1);
  });
});

describe("scream shockwave rings", () => {
  const arniAt = (x: number) => ({ left: x - 20, right: x + 20, top: -60, bottom: 0 });
  const grow = (r: Ring, ms: number) => {
    let ring = r;
    for (let t = 0; t < ms; t += 16) ring = stepRing(ring, 16);
    return ring;
  };

  it("one scream sends a few rings, one after another", () => {
    const rings = newRings(0, -30);
    expect(rings.length).toBe(SCREAM.rings);
    expect(rings[1].delayMs).toBeGreaterThan(rings[0].delayMs);
  });

  it("a ring pushes Arni away from the goat once, when its front reaches him", () => {
    let ring = newRings(0, -30)[0];
    expect(ringPush(ring, arniAt(150))).toBe(0);
    // Arni's near side is 130 px away: let the front just reach it.
    ring = grow(ring, (130 / SCREAM.ringSpeed) * 1000 + 32);
    expect(ringPush(ring, arniAt(150))).toBe(1);
    expect(ringPush(ring, arniAt(-150))).toBe(-1);
    expect(ringPush({ ...ring, pushed: true }, arniAt(150))).toBe(0);
  });

  it("fades out after a few tiles, so Arni well away is safe", () => {
    const ring = grow(newRings(0, -30)[0], 5000);
    expect(ring.done).toBe(true);
    expect(ringPush(ring, arniAt(SCREAM.ringMaxRadius + 100))).toBe(0);
  });

  it("a ring that has already passed doesn't push Arni when he walks inside it", () => {
    const ring = grow(newRings(0, -30)[0], 500);
    expect(ring.radius).toBeGreaterThan(150);
    expect(ringPush(ring, arniAt(40))).toBe(0);
  });

  it("the shove does no damage but takes control away long enough to push Arni off a ledge", () => {
    const s = applyShove({ ...initialPlayer(), grounded: true }, 1);
    expect(s.vx).toBe(TUNING.shoveX);
    expect(s.vy).toBeLessThan(0);
    expect(s.stunMs).toBeGreaterThan(0);
    expect(applyShove(initialPlayer(), -1).vx).toBe(-TUNING.shoveX);
    // Crouching on the ground braces him: a much smaller nudge, and he stays down and crouched.
    const braced = applyShove({ ...initialPlayer(), grounded: true, pose: "crouch" }, 1);
    expect(braced.vx).toBe(TUNING.shoveX * TUNING.shoveBraceMult);
    expect(TUNING.shoveBraceMult).toBeLessThanOrEqual(0.3);
    expect(braced.pose).toBe("crouch");
    expect(braced.grounded).toBe(true);
    expect(braced.vy).toBeGreaterThanOrEqual(0);
    // Crouching in mid-air doesn't count.
    expect(applyShove({ ...initialPlayer(), grounded: false, pose: "crouch" }, 1).vx).toBe(TUNING.shoveX);
    // Every ring of one scream together pushes him at least two tiles.
    const perRing = TUNING.shoveX * (TUNING.shoveStunMs / 1000) - 0.5 * TUNING.airDecel * (TUNING.shoveStunMs / 1000) ** 2;
    expect(perRing * SCREAM.rings).toBeGreaterThanOrEqual(2 * T);
  });
});

describe("fainting goat", () => {
  it("wanders slowly and turns at ledges", () => {
    const { outs } = run(initialAi("fainter", -1), sense(), 500);
    expect(Math.abs(outs[outs.length - 1].vx)).toBe(AI.fainter.walkSpeed);
    expect(AI.fainter.walkSpeed).toBeLessThan(AI.bunchling.speed);
    expect(events(run(initialAi("fainter", -1), sense({ groundAhead: false }), 50).outs)).toContain("turn");
  });

  it("startled, it goes stiff, topples over and stays down about 4 s, then gets up", () => {
    const stiff = aiStartle(initialAi("fainter", -1));
    expect(stiff.mode).toBe("stiff");
    const { s, outs } = run(stiff, sense(), AI.fainter.stiffMs + 50);
    expect(events(outs)).toContain("faint");
    expect(s.mode).toBe("fainted");
    expect(outs.every((o) => o.vx === 0)).toBe(true);
    expect(AI.fainter.faintMs).toBeGreaterThanOrEqual(3500);
    expect(AI.fainter.faintMs).toBeLessThanOrEqual(4500);
    const down = run(s, sense(), AI.fainter.faintMs - 100);
    expect(down.s.mode).toBe("fainted");
    const up = run(down.s, sense(), 200);
    expect(events(up.outs)).toContain("getup");
    expect(up.s.mode).toBe("walk");
  });

  it("startling it again while it's down doesn't keep it down longer", () => {
    const down = run(aiStartle(initialAi("fainter", -1)), sense(), AI.fainter.stiffMs + 1000).s;
    expect(aiStartle(down)).toEqual(down);
    // Other minions ignore startles.
    const b = initialAi("bunchling", -1);
    expect(aiStartle(b)).toEqual(b);
  });

  it("is startled by Arni landing nearby on its own floor, not far away or on a ledge above", () => {
    expect(startledByLanding(T, 0)).toBe(true);
    expect(startledByLanding(-2 * T, 10)).toBe(true);
    expect(startledByLanding(6 * T, 0)).toBe(false);
    expect(startledByLanding(T, -3 * T)).toBe(false);
  });

  it("warns before it gets up (it starts to twitch)", () => {
    expect(fainterWaking(500)).toBe(true);
    expect(fainterWaking(3000)).toBe(false);
    expect(fainterWaking(0)).toBe(false);
  });

  it("lying down it's a low platform (its back) where its feet were, high enough to add a tile to a charged jump", () => {
    const r = faintedRect(200, 640);
    expect(r.bottom).toBe(640);
    expect(r.bottom - r.top).toBe(FAINTED.stepPx);
    const charged = TUNING.chargedJumpVelocity ** 2 / (2 * TUNING.gravity);
    // From the floor a charged jump falls short of 5 tiles; from the goat's back it clears them, with room to spare.
    expect(charged).toBeLessThan(5 * T);
    expect(charged + FAINTED.stepPx).toBeGreaterThanOrEqual(5 * T + 8);
    expect((r.left + r.right) / 2).toBe(200);
    expect(r.right - r.left).toBeGreaterThanOrEqual(T);
  });

  it("never hurts Arni and can't be beaten (whips, stomps and fire just startle it)", () => {
    for (const mode of ["walk", "stiff", "fainted"] as const) {
      expect(contactHurts("fainter", mode), mode).toBe(false);
      expect(goatArmored("fainter", mode), mode).toBe(true);
    }
  });
});

describe("kid goats", () => {
  it("hop along on their own beat, only from the ground", () => {
    const { outs } = run(initialAi("kid", -1), sense(), 3000);
    const hops = outs.filter((o) => o.hopVy > 0);
    expect(hops.length).toBeGreaterThanOrEqual(2);
    expect(hops.length).toBeLessThanOrEqual(Math.ceil(3000 / AI.kid.hopEveryMs) + 1);
    expect(hops[0].events).toContain("hop");
    const airborne = run(initialAi("kid", -1), sense({ grounded: false }), 3000).outs;
    expect(airborne.some((o) => o.hopVy > 0)).toBe(false);
  });

  it("in a herd, neighbours hop one after another, so the group ripples like a wave", () => {
    expect(kidHopPhase(5)).not.toBe(kidHopPhase(6));
    expect(kidHopPhase(6) - kidHopPhase(5)).toBe(AI.kid.waveStepMs);
    const firstHop = (phase: number) => run(initialAi("kid", -1, phase), sense(), 3000).outs.findIndex((o) => o.hopVy > 0);
    expect(firstHop(kidHopPhase(6))).toBeGreaterThan(firstHop(kidHopPhase(5)));
    for (let tx = 0; tx < 40; tx++) expect(kidHopPhase(tx)).toBeLessThan(AI.kid.hopEveryMs);
  });

  it("turn back at walls and ledges", () => {
    expect(events(run(initialAi("kid", -1), sense({ groundAhead: false }), 50).outs)).toContain("turn");
    expect(events(run(initialAi("kid", -1), sense({ wallAhead: true }), 50).outs)).toContain("turn");
  });
});

describe("the goats sandbox", () => {
  it("has all four goats, and everything is within reach", () => {
    const l = parseLevel(GOATS_TEST_LEVEL);
    const kinds = l.spawns.map((s) => s.kind);
    for (const k of ["billyRam", "screamer", "fainter", "kid"]) expect(kinds, k).toContain(k);
    expect(l.spawns.filter((s) => s.kind === "kid").length).toBeGreaterThanOrEqual(4);
    expect(unreachableThings(l, jumpReach())).toEqual([]);
  });

  it("a fainting goat is a step: a ledge too high to jump becomes reachable with one under it", () => {
    const rows = (goat: string) => [
      "..............",
      "..............",
      "..........ooo.",
      ".........#####",
      "..........####",
      "..........####",
      "..........####",
      `.P......${goat}.####`,
      "##############",
    ];
    const without = unreachableThings(parseLevel(rows(".")), jumpReach());
    expect(without.length).toBeGreaterThan(0);
    expect(unreachableThings(parseLevel(rows("Z")), jumpReach())).toEqual([]);
  });
});
