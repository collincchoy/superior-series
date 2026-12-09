import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatified, spawnTextureKey } from "../../lib/arni/assets.js";
import { BLEAT_VOICE, bleatFor } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { renderSfx } from "../../lib/arni/audio/synth.js";
import { foeWeight, placedMinions } from "../../lib/arni/accolades.js";
import { SPAWNABLE_ENEMIES, countsAsFoe, enemyMaxHp, isEnemyKind, newEnemy } from "../../lib/arni/combat.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { AI, initialAi, stepAi, type AiOutput, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { foesLeftCue } from "../../lib/arni/foesLeft.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { breathFreezes, contactHurts, stompEffect } from "../../lib/arni/goats.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { AMBER_CHARS, SPAWN_CHARS, TILE_CHARS } from "../../lib/arni/level/legend.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { SKY_MINIONS_TEST_LEVEL } from "../../lib/arni/level/levels/skyMinionsTestLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { SKY_MINION_ART, skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import {
  BALLOONS,
  balloonsLeft,
  isSkyMinion,
  popBalloon,
  DROP_IMMUNITY_MS,
  droppedBunchling,
  hitImmune,
  shatterPop,
  whirrAudible,
  WHIRR,
  skyMinionTexture,
  SKY_MINION_KINDS,
} from "../../lib/arni/skyMinions.js";

const DT = 16;
const ASSET_DIR = join(__dirname, "../../../public/arni/assets");

const sense = (over: Partial<AiSense> = {}): AiSense => ({
  grounded: false,
  wallAhead: false,
  wallBehind: false,
  groundAhead: true,
  arniDx: 2000,
  arniDy: 0,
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

/**
 * A free-flying body that does what the AI says (no collisions): returns where it ends up and the
 * furthest it strayed from its home, as the scene's body would.
 */
function fly(kind: "bananacopter" | "balloonBunch", ms: number, over: (x: number, y: number) => Partial<AiSense> = () => ({})) {
  let s = initialAi(kind, 1);
  let x = 0;
  let y = 0;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  const outs: AiOutput[] = [];
  for (let t = 0; t < ms; t += DT) {
    const out = stepAi(s, sense({ homeDx: x, homeDy: y, ...over(x, y) }), DT, () => 0.99);
    s = out.state;
    outs.push(out);
    x += (out.vx * DT) / 1000;
    y += ((out.vy ?? 0) * DT) / 1000;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { s, x, y, minX, maxX, minY, maxY, outs };
}

describe("the Sky minions in the legend", () => {
  it("e is a Bananacopter and 9 a Balloon Bunch; both are placeable minions that count as foes", () => {
    expect(SPAWN_CHARS.e).toBe("bananacopter");
    expect(SPAWN_CHARS["9"]).toBe("balloonBunch");
    for (const k of SKY_MINION_KINDS) {
      expect(isEnemyKind(k), k).toBe(true);
      expect((SPAWNABLE_ENEMIES as readonly string[]).indexOf(k), k).toBeGreaterThanOrEqual(0);
      expect(countsAsFoe(k), k).toBe(true);
      expect(isSkyMinion(k), k).toBe(true);
    }
    expect(isSkyMinion("bunchling")).toBe(false);
  });

  it("the letters are used by nothing else", () => {
    for (const ch of ["e", "9"]) {
      expect(TILE_CHARS[ch], ch).toBeUndefined();
      expect(AMBER_CHARS[ch], ch).toBeUndefined();
    }
  });

  it("a Bananacopter has one heart; a Balloon Bunch has one per balloon", () => {
    expect(enemyMaxHp("bananacopter")).toBe(1);
    expect(enemyMaxHp("balloonBunch")).toBe(BALLOONS);
    expect(BALLOONS).toBe(2);
  });

  it("each counts once for All baddies, and a Balloon Bunch is still one foe after it drops", () => {
    expect(foeWeight("bananacopter")).toBe(1);
    expect(foeWeight("balloonBunch")).toBe(1);
    expect(foeWeight("bunchling")).toBe(1);
    const level = parseLevel(["P.e.9.9.", "########"]);
    expect(placedMinions(level)).toBe(3);
  });

  it("the foes-left cues count them like any other minion (10 left, then 3)", () => {
    expect(foesLeftCue(11, 10, 12)).toBe("ten");
    expect(foesLeftCue(4, 3, 12)).toBe("three");
  });
});

describe("Bananacopter: the wave patrol", () => {
  it("flies on its own: it always sets a vertical speed, never needing ground", () => {
    const { outs } = run(initialAi("bananacopter", 1), sense({ grounded: false, groundAhead: false }), 500);
    for (const o of outs) expect(typeof o.vy).toBe("number");
  });

  it("flies in a sine wave: it goes up and down around where it started", () => {
    const f = fly("bananacopter", 6000);
    expect(f.minY).toBeLessThan(-AI.bananacopter.bobPx * 0.8);
    expect(f.maxY).toBeGreaterThan(AI.bananacopter.bobPx * 0.8);
    expect(f.minY).toBeGreaterThanOrEqual(-AI.bananacopter.bobPx * 1.15);
    expect(f.maxY).toBeLessThanOrEqual(AI.bananacopter.bobPx * 1.15);
  });

  it("the wave doesn't drift: after many cycles it's still bobbing about its home height", () => {
    const f = fly("bananacopter", 60000);
    expect(f.maxY).toBeLessThanOrEqual(AI.bananacopter.bobPx * 1.15);
    expect(f.minY).toBeGreaterThanOrEqual(-AI.bananacopter.bobPx * 1.15);
  });

  it("two copters on different phases don't bob in step", () => {
    const a = stepAi(initialAi("bananacopter", 1, 0), sense(), 300).vy ?? 0;
    const b = stepAi(initialAi("bananacopter", 1, 700), sense(), 300).vy ?? 0;
    expect(a).not.toBeCloseTo(b, 0);
  });

  it("patrols back and forth at its own speed, turning at the ends of its range", () => {
    const f = fly("bananacopter", 20000);
    expect(f.outs.some((o) => o.vx === AI.bananacopter.speed)).toBe(true);
    expect(f.outs.some((o) => o.vx === -AI.bananacopter.speed)).toBe(true);
    expect(f.maxX).toBeLessThanOrEqual(AI.bananacopter.rangeTiles * T + 8);
    expect(f.minX).toBeGreaterThanOrEqual(-AI.bananacopter.rangeTiles * T - 8);
    expect(events(f.outs)).toContain("turn");
  });

  it("turns at a wall, in the air", () => {
    const out = stepAi(initialAi("bananacopter", 1), sense({ wallAhead: true }), DT);
    expect(out.events).toContain("turn");
    expect(out.state.facing).toBe(-1);
  });

  it("waits (rather than flickering) when boxed in by walls on both sides", () => {
    const out = stepAi(initialAi("bananacopter", 1), sense({ wallAhead: true, wallBehind: true }), DT);
    expect(out.vx).toBe(0);
    expect(out.state.facing).toBe(1);
  });

  it("whirs its propeller every so often (an event the scene turns into the sound)", () => {
    const { outs } = run(initialAi("bananacopter", 1), sense(), 4000);
    expect(events(outs).filter((e) => e === "whirr").length).toBeGreaterThanOrEqual(2);
  });

  it("doesn't notice Arni: it flies the same wherever he is", () => {
    const a = run(initialAi("bananacopter", 1), sense({ arniDx: 10, arniDy: 0 }), 1000).s;
    const b = run(initialAi("bananacopter", 1), sense({ arniDx: 3000, arniDy: 500 }), 1000).s;
    expect(a).toEqual(b);
  });
});

describe("Balloon Bunch: floating in place", () => {
  it("bobs gently up and down but never goes anywhere", () => {
    const f = fly("balloonBunch", 20000);
    expect(f.minY).toBeLessThan(-AI.balloonBunch.bobPx * 0.8);
    expect(f.maxY).toBeGreaterThan(AI.balloonBunch.bobPx * 0.8);
    expect(f.maxY).toBeLessThanOrEqual(AI.balloonBunch.bobPx * 1.15);
    expect(f.minY).toBeGreaterThanOrEqual(-AI.balloonBunch.bobPx * 1.15);
    expect(Math.abs(f.maxX)).toBeLessThanOrEqual(1);
    expect(Math.abs(f.minX)).toBeLessThanOrEqual(1);
    expect(AI.balloonBunch.bobPx).toBeLessThanOrEqual(16); // gently
  });

  it("is pulled back if something nudges it sideways", () => {
    const f = fly("balloonBunch", 3000, (x) => ({ homeDx: x + 20 }));
    expect(Math.abs(f.x)).toBeLessThan(20);
  });

  it("ignores Arni, walls and ledges", () => {
    const a = run(initialAi("balloonBunch", 1), sense({ arniDx: 20, wallAhead: true, groundAhead: false }), 1000).s;
    expect(a.facing).toBe(1);
    expect(a.mode).toBe("float");
  });
});

describe("Balloon Bunch: popping", () => {
  it("one hit pops one balloon; it keeps floating", () => {
    const first = popBalloon(newEnemy("balloonBunch"));
    expect(first.drops).toBe(false);
    expect(first.enemy.hp).toBe(1);
    expect(first.enemy.defeated).toBe(false);
    expect(balloonsLeft(first.enemy)).toBe(1);
  });

  it("the second pop sets it free: it drops and becomes a Bunchling", () => {
    const second = popBalloon(popBalloon(newEnemy("balloonBunch")).enemy);
    expect(second.drops).toBe(true);
    expect(second.enemy.hp).toBe(0);
    expect(balloonsLeft(second.enemy)).toBe(0);
    // what it becomes: a normal Bunchling with its own one heart
    expect(newEnemy("bunchling").hp).toBe(1);
  });

  it("a hit of any strength (sword whip) still pops only one balloon", () => {
    const sword = popBalloon(newEnemy("balloonBunch"));
    expect(sword.enemy.hp).toBe(1);
  });

  it("a Bananacopter isn't popped: it isn't a Balloon Bunch", () => {
    expect(balloonsLeft(newEnemy("bananacopter"))).toBe(0);
  });

  it("a stomp bounces Arni and is a plain hit; touching hurts; ice breath freezes either in the air", () => {
    for (const k of SKY_MINION_KINDS) {
      for (const m of ["walk", "float"] as const) {
        expect(stompEffect(k, m), `${k} ${m}`).toEqual({ bounce: true, effect: "hit" });
        expect(contactHurts(k, m), `${k} ${m}`).toBe(true);
        expect(breathFreezes(k, m), `${k} ${m}`).toBe(true);
      }
    }
  });
});

describe("Balloon Bunch: the drop", () => {
  it("the dropped Bunchling keeps `placed` and is exactly one foe, so the foes-left count doesn't change", () => {
    const d = droppedBunchling({ placed: true });
    expect(d.kind).toBe("bunchling");
    expect(d.placed).toBe(true);
    expect(d.enemy).toEqual(newEnemy("bunchling"));
    expect(foeWeight(d.kind)).toBe(foeWeight("balloonBunch"));
    expect(droppedBunchling({ placed: false }).placed).toBe(false);
  });

  it("the new Bunchling shrugs off hits for a moment (the swing, roar or shatter that freed it must not beat it)", () => {
    expect(DROP_IMMUNITY_MS).toBeGreaterThan(TUNING.whipMs);
    expect(hitImmune(DROP_IMMUNITY_MS)).toBe(true);
    expect(hitImmune(1)).toBe(true);
    expect(hitImmune(0)).toBe(false);
    expect(hitImmune(-16)).toBe(false);
  });

  it("shattering the ice pops every balloon at once: it drops, but is not beaten", () => {
    const s = shatterPop(newEnemy("balloonBunch"));
    expect(s.drops).toBe(true);
    expect(s.enemy.hp).toBe(0);
    expect(shatterPop(popBalloon(newEnemy("balloonBunch")).enemy).drops).toBe(true);
  });
});

describe("the propeller's whirr is limited", () => {
  it("is heard only when it's near in both directions, and at most once per WHIRR.gapMs overall", () => {
    expect(whirrAudible(100, 50, 0, WHIRR.gapMs)).toBe(true);
    expect(whirrAudible(WHIRR.nearX + 1, 0, 0, WHIRR.gapMs)).toBe(false);
    expect(whirrAudible(0, WHIRR.nearY + 1, 0, WHIRR.gapMs)).toBe(false);
    expect(whirrAudible(0, 0, 1000, 1000 + WHIRR.gapMs - 1)).toBe(false);
    expect(whirrAudible(0, 0, 1000, 1000 + WHIRR.gapMs)).toBe(true);
  });
});

describe("a dropped Balloon Bunch is a normal Bunchling", () => {
  it("walks like one (panics, turns at walls)", () => {
    const b = initialAi("bunchling", -1);
    expect(run(b, sense({ grounded: true }), 400).last.vx).not.toBe(0);
  });
});

describe("art", () => {
  const list = skyMinionAssetList();

  it("lists every frame once, with prefixed keys outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(SKY_MINION_ART).sort());
    for (const k of keys) {
      expect(k.startsWith("sky-"), k).toBe(true);
      expect(k in ASSETS, k).toBe(false);
    }
  });

  it("has a Safari-safe SVG of the listed size on disk for each", () => {
    for (const a of list) {
      const path = join(ASSET_DIR, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`height="${a.height}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
    }
  });

  it("each pose shows the right frame (the propeller spins between two)", () => {
    const A = SKY_MINION_ART;
    expect(skyMinionTexture("bananacopter", 2, 0)).toBe(A.bananacopter);
    expect(skyMinionTexture("bananacopter", 2, 70)).not.toBe(skyMinionTexture("bananacopter", 2, 0));
    expect([A.bananacopter, A.bananacopterSpin]).toContain(skyMinionTexture("bananacopter", 2, 70));
    expect(skyMinionTexture("balloonBunch", 2, 0)).toBe(A.balloonBunch);
    expect(skyMinionTexture("balloonBunch", 1, 0)).toBe(A.balloonBunchOne);
    expect(skyMinionTexture("bunchling", 1, 0)).toBeNull();
  });

  it("each minion has a spawn texture, and every frame has a goat skin (goats on a propeller cap / on balloons)", () => {
    expect(spawnTextureKey("bananacopter")).toBe(SKY_MINION_ART.bananacopter);
    expect(spawnTextureKey("balloonBunch")).toBe(SKY_MINION_ART.balloonBunch);
    for (const key of Object.values(SKY_MINION_ART)) {
      expect(GOAT_SKINS[key], key).toBeDefined();
      expect(goatified(key, true), key).not.toBe(key);
      expect(goatified(key, false), key).toBe(key);
    }
  });
});

describe("sounds", () => {
  it("the propeller whirr and the balloon pop have recipes and goat-mode bleats that render", () => {
    for (const id of ["propeller", "balloonPop"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
      expect(renderSfx(bleatFor(id), 22050).length, id).toBeGreaterThan(0);
    }
  });
});

describe("the sandbox", () => {
  const level = parseLevel(SKY_MINIONS_TEST_LEVEL);
  const count = (kind: string) => level.spawns.filter((s) => s.kind === kind).length;

  it("is a preview-only sandbox", () => {
    expect(DEV_SANDBOXES).toContain("skyMinions");
    expect(PREVIEW_SANDBOXES).toContain("skyMinions");
  });

  it("has a few of each, away from the spawn, and everything reachable without a power", () => {
    expect(count("bananacopter")).toBeGreaterThanOrEqual(2);
    expect(count("balloonBunch")).toBeGreaterThanOrEqual(2);
    for (const s of level.spawns) {
      if (!isSkyMinion(s.kind as never)) continue;
      expect(Math.abs(s.tx - level.playerStart.tx), `${s.kind} ${s.tx}`).toBeGreaterThanOrEqual(8);
    }
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});

describe("flag off: the live game has none of it", () => {
  it("the live manifest has no Sky minion art, and no live level places one", () => {
    for (const k of Object.keys(ASSETS)) expect(k.startsWith("sky-"), k).toBe(false);
    for (const def of LEVELS.slice(0, LIVE_LEVEL_COUNT)) {
      const kinds = parseLevel(def.rows).spawns.map((s) => s.kind as string);
      expect(kinds, def.id).not.toContain("bananacopter");
      expect(kinds, def.id).not.toContain("balloonBunch");
    }
  });

  it("the v1 minions think exactly as before: no vertical motion, same numbers", () => {
    for (const kind of ["bunchling", "peelback", "bruiser", "spotter", "mush", "crownie"] as const) {
      const out = stepAi(initialAi(kind, 1), { grounded: true, wallAhead: false, wallBehind: false, groundAhead: true, arniDx: 3 * T, arniDy: 0 }, DT, () => 0.99);
      expect(out.vy, kind).toBeUndefined();
    }
    expect(AI.bunchling).toEqual({ speed: 90, decideMs: 700, panicChance: 0.35, panicMs: 450 });
    expect(AI.peelback).toEqual({ patrolSpeed: 70, chargeSpeed: 430, sightTiles: 7, sightDy: 48, windupMs: 380, chargeMaxMs: 1300, dizzyMs: 1000 });
    expect(initialAi("bunchling", -1)).toEqual({ kind: "bunchling", facing: -1, mode: "walk", timerMs: 700, throwMs: 0, gooDist: 0, vx: 0, vy: 0, phaseMs: 0 });
    expect(stompEffect("bunchling", "walk")).toEqual({ bounce: true, effect: "hit" });
    expect(enemyMaxHp("bunchling")).toBe(1);
  });
});
