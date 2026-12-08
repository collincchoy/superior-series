import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, spawnTextureKey } from "../../lib/arni/assets.js";
import { BLEAT_VOICE, bleatFor } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { renderSfx } from "../../lib/arni/audio/synth.js";
import { SPAWNABLE_ENEMIES, countsAsFoe, enemyMaxHp, isEnemyKind } from "../../lib/arni/combat.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { AI, initialAi, stepAi, type AiOutput, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { breathFreezes, contactHurts, stompEffect } from "../../lib/arni/goats.js";
import { LAGOON_MINION_ART, LAGOON_MINION_KINDS, lagoonMinionTexture, puffnanaSpiky, sharkBodyControl } from "../../lib/arni/lagoonMinions.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { AMBER_CHARS, SPAWN_CHARS, TILE_CHARS } from "../../lib/arni/level/legend.js";
import { LAGOON_TEST_DEF, LAGOON_TEST_LEVEL } from "../../lib/arni/level/levels/lagoonTestLevel.js";
import { TIDES_TEST_DEF, TIDES_TEST_LEVEL } from "../../lib/arni/level/levels/tidesTestLevel.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { rectHitsSolid } from "../../lib/arni/level/collision.js";
import { waterContact, waterProblems, waterSurfaceY } from "../../lib/arni/water.js";

const DT = 16;
const ASSET_DIR = join(__dirname, "../../../public/arni/assets");

/** A swimmer's senses: fully under water, Arni far away and dry unless said otherwise. */
const sense = (over: Partial<AiSense> = {}): AiSense => ({
  grounded: false,
  wallAhead: false,
  wallBehind: false,
  groundAhead: true,
  arniDx: 2000,
  arniDy: 0,
  submerged: 1,
  waterAhead: true,
  arniInWater: false,
  ...over,
});

function run(s0: AiState, sn: AiSense | ((s: AiState) => AiSense), ms: number): { s: AiState; outs: AiOutput[]; last: AiOutput } {
  let s = s0;
  const outs: AiOutput[] = [];
  for (let t = 0; t < ms; t += DT) {
    const out = stepAi(s, typeof sn === "function" ? sn(s) : sn, DT, () => 0.99);
    s = out.state;
    outs.push(out);
  }
  return { s, outs, last: outs[outs.length - 1] };
}
const events = (outs: AiOutput[]) => outs.reduce<string[]>((a, o) => a.concat(o.events), []);

describe("the Lagoon minions in the legend", () => {
  it("T is a Peel Shark and z a Puffnana; both are one-heart minions that count as foes", () => {
    expect(SPAWN_CHARS.T).toBe("peelShark");
    expect(SPAWN_CHARS.z).toBe("puffnana");
    for (const k of LAGOON_MINION_KINDS) {
      expect(isEnemyKind(k), k).toBe(true);
      expect((SPAWNABLE_ENEMIES as readonly string[]).indexOf(k), k).toBeGreaterThanOrEqual(0);
      expect(enemyMaxHp(k), k).toBe(1);
      expect(countsAsFoe(k), k).toBe(true); // the "beat every baddie" trophy
    }
  });

  it("the letters are used by nothing else", () => {
    for (const ch of ["T", "z"]) {
      expect(TILE_CHARS[ch], ch).toBeUndefined();
      expect(AMBER_CHARS[ch], ch).toBeUndefined();
    }
  });
});

describe("Peel Shark: patrol", () => {
  it("swims back and forth under the surface without falling", () => {
    const { last } = run(initialAi("peelShark", 1), sense(), 400);
    expect(last.vx).toBe(AI.peelShark.swimSpeed);
    expect(last.vy ?? 0).toBe(0);
  });

  it("turns at a wall and at the edge of the water, but never swims out of it", () => {
    const wall = run(initialAi("peelShark", 1), sense({ wallAhead: true }), 100);
    expect(events(wall.outs)).toContain("turn");
    const edge = stepAi(initialAi("peelShark", 1), sense({ waterAhead: false }), DT);
    expect(edge.events).toContain("turn");
    expect(edge.state.facing).toBe(-1);
  });

  it("sinks back down when it drifts up through the surface (it stays in the water)", () => {
    const out = stepAi(initialAi("peelShark", 1), sense({ submerged: 0.7 }), DT);
    expect(out.vy ?? 0).toBeGreaterThan(0);
  });
});

describe("Peel Shark: telegraph and lunge", () => {
  const near = sense({ arniDx: 4 * T, arniDy: 0, arniInWater: true });

  it("an Arni in the water ahead, within range, makes it telegraph first (a beat of nothing)", () => {
    const first = stepAi(initialAi("peelShark", 1), near, DT);
    expect(first.state.mode).toBe("windup");
    expect(first.events).toContain("spotted");
    const { s, outs } = run(first.state, near, AI.peelShark.windupMs - 3 * DT);
    expect(s.mode).toBe("windup");
    for (const o of outs) expect(o.vx).toBe(0);
  });

  it("then lunges fast at where Arni is", () => {
    const { s, outs } = run(initialAi("peelShark", 1), near, AI.peelShark.windupMs + 3 * DT);
    expect(s.mode).toBe("lunge");
    expect(events(outs)).toContain("charge");
    const last = outs[outs.length - 1];
    expect(Math.abs(last.vx)).toBeGreaterThan(AI.peelShark.swimSpeed * 3);
  });

  it("the lunge heads toward Arni, up or down, and tilts no more than a bit", () => {
    const below = run(initialAi("peelShark", 1), sense({ arniDx: 3 * T, arniDy: 3 * T, arniInWater: true }), AI.peelShark.windupMs + 3 * DT).last;
    expect(below.vx).toBeGreaterThan(0);
    expect(below.vy ?? 0).toBeGreaterThan(0);
    const steep = run(initialAi("peelShark", 1), sense({ arniDx: 10, arniDy: 3 * T, arniInWater: true }), AI.peelShark.windupMs + 3 * DT).last;
    const speed = Math.hypot(steep.vx, steep.vy ?? 0);
    expect(speed).toBeCloseTo(AI.peelShark.lungeSpeed, 0);
    expect(Math.abs(steep.vy ?? 0) / speed).toBeLessThanOrEqual(AI.peelShark.maxTilt + 1e-6);
  });

  it("ignores Arni when he's out of the water, behind it, or out of range", () => {
    expect(stepAi(initialAi("peelShark", 1), sense({ arniDx: 4 * T, arniInWater: false }), DT).state.mode).toBe("walk");
    expect(stepAi(initialAi("peelShark", 1), sense({ arniDx: -4 * T, arniInWater: true }), DT).state.mode).toBe("walk");
    expect(stepAi(initialAi("peelShark", 1), sense({ arniDx: 9 * T, arniInWater: true }), DT).state.mode).toBe("walk");
    expect(stepAi(initialAi("peelShark", 1), sense({ arniDx: 4 * T, arniDy: 5 * T, arniInWater: true }), DT).state.mode).toBe("walk");
  });

  it("a lunge ends tired (dizzy) after its time, at a wall, or at the water's edge, then it patrols again", () => {
    const lunging = run(initialAi("peelShark", 1), near, AI.peelShark.windupMs + 3 * DT).s;
    const timed = run(lunging, sense(), AI.peelShark.lungeMs + 3 * DT);
    expect(events(timed.outs)).toContain("dizzy");
    expect(stepAi(lunging, sense({ wallAhead: true }), DT).state.mode).toBe("dizzy");
    expect(stepAi(lunging, sense({ waterAhead: false }), DT).state.mode).toBe("dizzy");
    const tired = stepAi(lunging, sense({ wallAhead: true }), DT).state;
    expect(stepAi(tired, sense(), DT).vx).toBe(0);
    expect(run(tired, sense(), AI.peelShark.tiredMs + 3 * DT).s.mode).toBe("walk");
  });

  it("a lunge up never breaks the surface: it slides along under it", () => {
    const lunging = run(initialAi("peelShark", 1), sense({ arniDx: 3 * T, arniDy: -3 * T, arniInWater: true }), AI.peelShark.windupMs + 3 * DT).s;
    const out = stepAi(lunging, sense({ submerged: 0.9 }), DT);
    expect(out.vy ?? 0).toBeGreaterThanOrEqual(0);
    expect(out.vx).toBeGreaterThan(0);
  });
});

describe("Peel Shark: stranded when the tide drops", () => {
  const dry = sense({ grounded: true, submerged: 0 });

  it("out of the water it flops: no swimming, no lunge, and it hops a little", () => {
    const first = stepAi(initialAi("peelShark", 1), dry, DT);
    expect(first.state.mode).toBe("flop");
    expect(first.events).toContain("strand");
    expect(first.vx).toBe(0);
    const { outs } = run(first.state, dry, AI.peelShark.flopHopMs * 2 + DT);
    expect(outs.some((o) => o.hopVy > 0)).toBe(true);
    expect(outs.every((o) => o.vx === 0)).toBe(true);
  });

  it("it doesn't notice Arni while stranded", () => {
    const s = run(initialAi("peelShark", 1), sense({ ...dry, arniDx: 3 * T, arniInWater: true }), 400).s;
    expect(s.mode).toBe("flop");
  });

  it("only hops while it's on the ground (not mid-air)", () => {
    const { outs } = run(initialAi("peelShark", 1), sense({ grounded: false, submerged: 0 }), 3000);
    expect(outs.some((o) => o.hopVy > 0)).toBe(false);
  });

  it("when the water comes back it swims again", () => {
    const flopping = run(initialAi("peelShark", 1), dry, 300).s;
    const out = stepAi(flopping, sense({ grounded: true, submerged: 0.8 }), DT);
    expect(out.state.mode).toBe("walk");
    expect(out.events).toContain("refloat");
  });

  it("half under the surface still counts as water; barely wet doesn't", () => {
    expect(stepAi(initialAi("peelShark", 1), sense({ submerged: 0.6 }), DT).state.mode).toBe("walk");
    expect(stepAi(initialAi("peelShark", 1), sense({ submerged: 0.3 }), DT).state.mode).toBe("flop");
  });

  it("a lunge cut short by a falling tide drops into a flop", () => {
    const lunging = run(initialAi("peelShark", 1), sense({ arniDx: 3 * T, arniInWater: true }), AI.peelShark.windupMs + 3 * DT).s;
    expect(stepAi(lunging, dry, DT).state.mode).toBe("flop");
  });
});

describe("Peel Shark: what touching it does", () => {
  it("hurts while swimming, telegraphing and lunging; harmless when stranded or worn out (stompable and whippable too)", () => {
    for (const m of ["walk", "windup", "lunge"] as const) expect(contactHurts("peelShark", m), m).toBe(true);
    for (const m of ["flop", "dizzy"] as const) expect(contactHurts("peelShark", m), m).toBe(false);
  });

  it("a stomp always hits it and bounces Arni (stomp it from above)", () => {
    for (const m of ["walk", "windup", "lunge", "flop", "dizzy"] as const) expect(stompEffect("peelShark", m), m).toEqual({ bounce: true, effect: "hit" });
  });
});

describe("Puffnana", () => {
  const ground = (over: Partial<AiSense> = {}): AiSense => ({
    grounded: true,
    wallAhead: false,
    wallBehind: false,
    groundAhead: true,
    arniDx: 2000,
    arniDy: 0,
    ...over,
  });
  const close = ground({ arniDx: 2 * T, arniDy: 0 });

  it("walks slowly back and forth, turning at ledges and walls, in the air or in water", () => {
    const { last } = run(initialAi("puffnana", 1), ground(), 300);
    expect(last.vx).toBe(AI.puffnana.walkSpeed);
    expect(stepAi(initialAi("puffnana", 1), ground({ groundAhead: false }), DT).events).toContain("turn");
    // the same walk with the water senses present
    expect(run(initialAi("puffnana", 1), ground({ submerged: 1, waterAhead: true }), 300).last.vx).toBe(AI.puffnana.walkSpeed);
  });

  it("when Arni gets close it stops and swells (the telegraph: not spiky yet)", () => {
    const first = stepAi(initialAi("puffnana", 1), close, DT);
    expect(first.state.mode).toBe("windup");
    expect(first.events).toContain("aim");
    expect(first.vx).toBe(0);
    expect(puffnanaSpiky("windup")).toBe(false);
  });

  it("then puffs into spikes for a window, then deflates, then rests before it can puff again", () => {
    let t = 0;
    const seen: string[] = [];
    let s = initialAi("puffnana", 1);
    let evs: string[] = [];
    for (; t < 6000; t += DT) {
      const out = stepAi(s, close, DT);
      s = out.state;
      evs = evs.concat(out.events);
      if (seen[seen.length - 1] !== s.mode) seen.push(s.mode);
    }
    expect(seen.slice(0, 5)).toEqual(["windup", "puffed", "deflate", "walk", "windup"]);
    expect(evs).toContain("puff");
    expect(evs).toContain("deflate");
  });

  it("the spiky window lasts as long as it says; the deflate is safe again", () => {
    let s = run(initialAi("puffnana", 1), close, AI.puffnana.windupMs + 3 * DT).s;
    expect(s.mode).toBe("puffed");
    const spikyFor = (() => {
      let ms = 0;
      while (s.mode === "puffed") {
        s = stepAi(s, close, DT).state;
        ms += DT;
      }
      return ms;
    })();
    expect(Math.abs(spikyFor - AI.puffnana.puffedMs)).toBeLessThanOrEqual(DT * 2);
    expect(s.mode).toBe("deflate");
    expect(puffnanaSpiky("deflate")).toBe(false);
  });

  it("stays put while swelling, spiky and deflating, even if Arni leaves", () => {
    let s = initialAi("puffnana", 1);
    for (let t = 0; t < AI.puffnana.windupMs + AI.puffnana.puffedMs + AI.puffnana.deflateMs - 4 * DT; t += DT) {
      const out = stepAi(s, t === 0 ? close : ground(), DT);
      s = out.state;
      expect(out.vx).toBe(0);
    }
  });

  it("far away it never puffs; Arni far above or below doesn't set it off either", () => {
    expect(run(initialAi("puffnana", 1), ground({ arniDx: 6 * T }), 3000).s.mode).toBe("walk");
    expect(stepAi(initialAi("puffnana", 1), ground({ arniDx: T, arniDy: -4 * T }), DT).state.mode).toBe("walk");
  });

  it("only the puffed window is spiky", () => {
    expect(puffnanaSpiky("puffed")).toBe(true);
    for (const m of ["walk", "windup", "deflate", "dizzy"] as const) expect(puffnanaSpiky(m), m).toBe(false);
  });

  it("stomping it while it's spiky hurts Arni and doesn't bounce; any other time it's a normal stomp", () => {
    expect(stompEffect("puffnana", "puffed")).toEqual({ bounce: false, effect: "hurt" });
    for (const m of ["walk", "windup", "deflate"] as const) expect(stompEffect("puffnana", m), m).toEqual({ bounce: true, effect: "hit" });
  });

  it("touching it always hurts; whip, fire and sword aren't touches, so they work in every mode", () => {
    for (const m of ["walk", "windup", "puffed", "deflate"] as const) expect(contactHurts("puffnana", m), m).toBe(true);
  });
});

describe("ice breath and Baby Arni", () => {
  it("ice breath freezes both minions in any pose, like other minions", () => {
    for (const m of ["walk", "windup", "lunge", "flop", "dizzy"] as const) expect(breathFreezes("peelShark", m), m).toBe(true);
    for (const m of ["walk", "windup", "puffed", "deflate"] as const) expect(breathFreezes("puffnana", m), m).toBe(true);
  });
});

describe("art", () => {
  it("every frame is in the Lagoon manifest, has an SVG that exists, and shows the right pose", () => {
    const list = lagoonAssetList();
    for (const key of Object.values(LAGOON_MINION_ART)) {
      const a = list.filter((x) => x.key === key)[0];
      expect(a, key).toBeDefined();
      expect(existsSync(join(ASSET_DIR, a.file)), a.file).toBe(true);
      const src = readFileSync(join(ASSET_DIR, a.file), "utf8");
      expect(src).toMatch(new RegExp(`width="${a.width}" height="${a.height}"`));
    }
    expect(lagoonMinionTexture("peelShark", "walk")).toBe(LAGOON_MINION_ART.peelShark);
    expect(lagoonMinionTexture("peelShark", "windup")).toBe(LAGOON_MINION_ART.peelSharkAlert);
    expect(lagoonMinionTexture("peelShark", "lunge")).toBe(LAGOON_MINION_ART.peelSharkAlert);
    expect(lagoonMinionTexture("peelShark", "flop")).toBe(LAGOON_MINION_ART.peelSharkFlop);
    expect(lagoonMinionTexture("peelShark", "dizzy")).toBe(LAGOON_MINION_ART.peelSharkFlop);
    expect(lagoonMinionTexture("puffnana", "walk")).toBe(LAGOON_MINION_ART.puffnana);
    expect(lagoonMinionTexture("puffnana", "puffed")).toBe(LAGOON_MINION_ART.puffnanaPuffed);
    expect(lagoonMinionTexture("bunchling", "walk")).toBeNull();
  });

  it("each minion has a spawn texture, and every frame has a goat skin", () => {
    expect(spawnTextureKey("peelShark")).toBe(LAGOON_MINION_ART.peelShark);
    expect(spawnTextureKey("puffnana")).toBe(LAGOON_MINION_ART.puffnana);
    for (const key of Object.values(LAGOON_MINION_ART)) expect(GOAT_SKINS[key], key).toBeDefined();
  });
});

describe("sounds", () => {
  it("the lunge and the puff have recipes and goat-mode bleats that render", () => {
    for (const id of ["sharkLunge", "puff"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
      expect(renderSfx(bleatFor(id), 22050).length, id).toBeGreaterThan(0);
    }
  });
});

describe("sandboxes", () => {
  const reach = jumpReach();
  const count = (rows: readonly string[], kind: string) => parseLevel(rows).spawns.filter((s) => s.kind === kind).length;

  it("the lagoon sandbox has a few of each, away from the spawn", () => {
    expect(count(LAGOON_TEST_LEVEL, "peelShark")).toBeGreaterThanOrEqual(2);
    expect(count(LAGOON_TEST_LEVEL, "puffnana")).toBeGreaterThanOrEqual(2);
    const level = parseLevel(LAGOON_TEST_LEVEL);
    for (const s of level.spawns) {
      if (s.kind !== "peelShark" && s.kind !== "puffnana") continue;
      expect(Math.abs(s.tx - level.playerStart.tx), `${s.kind} ${s.tx}`).toBeGreaterThanOrEqual(8);
    }
    if (LAGOON_TEST_DEF.kind !== "fixed") throw new Error("the sandbox's water is fixed");
    expect(unreachableThings(level, reach, LAGOON_TEST_DEF.surface)).toEqual([]);
  });

  it("the tides sandbox strands a shark at low tide, and is reachable at both tides", () => {
    const level = parseLevel(TIDES_TEST_LEVEL);
    expect(waterProblems(level, TIDES_TEST_DEF)).toEqual([]);
    if (TIDES_TEST_DEF.kind !== "tide") throw new Error("the sandbox is a tide");
    const lowLine = TIDES_TEST_DEF.low;
    const sharks = level.spawns.filter((s) => s.kind === "peelShark");
    expect(sharks.length).toBeGreaterThanOrEqual(3);
    // at least one starts above low water (so it's stranded until the tide comes in) and at least one is wet
    expect(sharks.some((s) => s.ty < lowLine)).toBe(true);
    expect(sharks.some((s) => s.ty >= lowLine)).toBe(true);
    expect(count(TIDES_TEST_LEVEL, "puffnana")).toBeGreaterThanOrEqual(2);
    for (const s of level.spawns) {
      if (s.kind === "peelShark" || s.kind === "puffnana") expect(Math.abs(s.tx - level.playerStart.tx), `${s.kind} ${s.tx}`).toBeGreaterThanOrEqual(5);
    }
    for (const row of [TIDES_TEST_DEF.low, TIDES_TEST_DEF.high]) expect(unreachableThings(level, reach, row), `surface row ${row}`).toEqual([]);
  });
});

describe("flag off: the live game has none of it", () => {
  it("the live manifest has no Lagoon minion art, and no live level places one", () => {
    for (const k of Object.keys(ASSETS)) expect(/shark|puffnana/.test(k), k).toBe(false);
    for (const def of LEVELS.slice(0, LIVE_LEVEL_COUNT)) {
      const kinds = parseLevel(def.rows).spawns.map((s) => s.kind as string);
      expect(kinds, def.id).not.toContain("peelShark");
      expect(kinds, def.id).not.toContain("puffnana");
    }
  });

  it("the v1 minions think exactly as before: no vertical motion, same numbers", () => {
    for (const kind of ["bunchling", "peelback", "bruiser", "spotter", "mush", "crownie"] as const) {
      const out = stepAi(initialAi(kind, 1), { grounded: true, wallAhead: false, wallBehind: false, groundAhead: true, arniDx: 3 * T, arniDy: 0 }, DT, () => 0.99);
      expect(out.vy, kind).toBeUndefined();
    }
    expect(AI.peelback).toEqual({ patrolSpeed: 70, chargeSpeed: 430, sightTiles: 7, sightDy: 48, windupMs: 380, chargeMaxMs: 1300, dizzyMs: 1000 });
    expect(AI.bunchling).toEqual({ speed: 90, decideMs: 700, panicChance: 0.35, panicMs: 450 });
    expect(contactHurts("bunchling", "walk")).toBe(true);
    expect(stompEffect("bunchling", "walk")).toEqual({ bounce: true, effect: "hit" });
  });
});

describe("Peel Shark: the body on real terrain", () => {
  const GRAV = 1800;
  const level = parseLevel(TIDES_TEST_LEVEL);
  const BEACH_TOP = 11 * T;
  const W = 40;
  const H = 28;

  /**
   * One frame of the scene's wiring: the AI's senses come from the real water + terrain, its answer goes
   * through sharkBodyControl, and gravity/solid-stop work as the Arcade body + tile colliders do.
   */
  function simulate(startFeet: number, startVy: number, ms: number) {
    const x = 7 * T + 4;
    let bottom = startFeet;
    let vy = startVy;
    let grounded = false;
    let s = initialAi("peelShark", 1, 0);
    let hops = 0;
    let flopped = false;
    let deepest = bottom;
    for (let t = 0; t < ms; t += DT) {
      const surface = waterSurfaceY(TIDES_TEST_DEF, t);
      const sub = waterContact(level, surface, { left: x, right: x + W, top: bottom - H, bottom }).submerged;
      const out = stepAi(s, sense({ grounded, submerged: sub }), DT, () => 0.99);
      s = out.state;
      const ctl = sharkBodyControl(s.mode, out.vy);
      if (ctl.vy !== undefined) vy = ctl.vy;
      if (out.hopVy > 0) {
        vy = -out.hopVy;
        hops++;
      }
      if (s.mode === "flop") flopped = true;
      if (ctl.gravity) vy += GRAV * (DT / 1000);
      const next = bottom + vy * (DT / 1000);
      grounded = false;
      if (vy > 0 && rectHitsSolid(level, x, next - H, x + W, next)) {
        bottom = Math.floor(next / T) * T;
        vy = 0;
        grounded = true;
      } else bottom = next;
      deepest = Math.max(deepest, bottom);
    }
    return { bottom, hops, flopped, deepest, mode: s.mode };
  }

  it("falls at most as far as the beach: a stranded shark never sinks into the ground", () => {
    // Stranded in mid-air while sinking at the AI's own sink speed, above the beach.
    const r = simulate(BEACH_TOP - 60, AI.peelShark.sinkSpeed, 20000);
    expect(r.deepest).toBeLessThanOrEqual(BEACH_TOP);
    expect(r.flopped).toBe(true);
  });

  it("a shark that strands while moving down lands on the beach and hops", () => {
    const r = simulate(BEACH_TOP - 4, 231, 12000);
    expect(r.deepest).toBeLessThanOrEqual(BEACH_TOP);
    expect(r.hops).toBeGreaterThan(0);
  });

  it("only a stranded shark gets gravity; a swimmer's vertical speed is the AI's", () => {
    expect(sharkBodyControl("flop", undefined)).toEqual({ gravity: true, vy: undefined });
    expect(sharkBodyControl("walk", 90)).toEqual({ gravity: false, vy: 90 });
  });
});
