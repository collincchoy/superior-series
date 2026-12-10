import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PLANTAIN, PLANTAIN_BOSS, plantainCrew, type PlantainState } from "../../lib/arni/plantain.js";
import type { BossAction, BossSense } from "../../lib/arni/bossDef.js";
import { PLANTAIN_ART, plantainAssetList } from "../../lib/arni/plantainArt.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { goatified } from "../../lib/arni/assets.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { AI, initialAi, stepAi, type AiSense, type AiState } from "../../lib/arni/enemyAi.js";
import { SPAWNABLE_ENEMIES, enemyMaxHp } from "../../lib/arni/combat.js";
import { foeWeight } from "../../lib/arni/accolades.js";
import { CREW, crewLandings, pirateTexture, swingPose, swingSide, swingSpec } from "../../lib/arni/crew.js";
import { LEVEL_W4_5 } from "../../lib/arni/level/levels/w4-5.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findArena } from "../../lib/arni/arena.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { SPAWN_CHARS } from "../../lib/arni/level/legend.js";

const B = PLANTAIN_BOSS;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });

/** Phase 1, played with fixed senses and two hits, as "time:events|actions" up to the flood. Recorded before the crew existed. */
function phase1Trace(difficulty: number): string[] {
  let s = B.initial(difficulty, {}) as PlantainState;
  const trace: string[] = [];
  let stunnedAt = -1;
  for (let t = 0; t < 120000; t += 16) {
    if ((s.mode === "reload" || s.mode === "aim") && t >= 5000 && stunnedAt < 0) {
      s = B.hit(s, "reflect").state;
      stunnedAt = t;
      trace.push(`${t}:reflect->${s.mode}`);
    } else if (s.mode === "stunned" && t >= stunnedAt + 500) {
      s = B.hit(s, "whip").state;
      stunnedAt = -1;
      trace.push(`${t}:whip->${s.mode}`);
    }
    const out = B.step(s, sense(), 16);
    s = out.state;
    const acts = out.actions.map((a) => (a.kind === "cannon" ? `cannon(${Math.round(a.dx)},${Math.round(a.dy)},${a.speed})` : a.kind === "flood" ? `flood(${a.step})` : a.kind));
    if (out.events.length || acts.length) trace.push(`${t}:${out.events.join(",")}|${acts.join(",")}`);
    if (out.events.indexOf("flood") >= 0) break;
  }
  return trace;
}

describe("golden: phase 1 is unchanged by the crew", () => {
  it("difficulty 5 plays exactly as before", () => {
    expect(phase1Trace(5)).toEqual([
      "3648:aim|",
      "4448:fire|cannon(-300,-24,420)",
      "5008:reflect->stunned",
      "5520:whip->hurt",
      "6432:reflect->stunned",
      "6944:whip->hurt",
      "7840:floodWarn|flood(warn)",
      "9344:flood|flood(advance)",
    ]);
  });
  it("difficulty 10 plays exactly as before", () => {
    expect(phase1Trace(10)).toEqual([
      "2992:aim|",
      "3792:fire|cannon(-300,-24,500)",
      "5008:reflect->stunned",
      "5520:whip->hurt",
      "6432:reflect->stunned",
      "6944:whip->hurt",
      "7856:reflect->stunned",
      "8368:whip->hurt",
      "9264:floodWarn|flood(warn)",
      "10768:flood|flood(advance)",
    ]);
  });
});

interface Run {
  s: PlantainState;
  log: { t: number; kind: string }[];
}
/** Step `ms` more, logging crew swings (time since this call began). */
function run(s: PlantainState, ms: number, sn: BossSense = sense()): Run {
  const log: Run["log"] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = B.step(s, sn, 16);
    s = out.state;
    for (const a of out.actions) if (a.kind === "swingIn") log.push({ t, kind: `swing${a.count}` });
    for (const e of out.events) if (e === "crew") log.push({ t, kind: "crew" });
  }
  return { s, log };
}
const ready = (s: PlantainState) => run(s, PLANTAIN.introMs + 100).s;
/** Stun, whip: one hit. */
const oneHit = (s: PlantainState) => B.hit(B.hit(ready(s), "reflect").state, "whip").state;
const toPhase2 = (d: number): PlantainState => {
  let s = B.initial(d, {}) as PlantainState;
  const n = s.cfg.hitsPerPhase;
  for (let i = 0; i < n; i++) s = oneHit(s);
  return run(s, PLANTAIN.hurtMs + PLANTAIN.warnMs + PLANTAIN.floodMs + 50).s;
};

describe("Captain Plantain's crew (phase 2 only)", () => {
  it("a phase 1 fight never calls the crew", () => {
    const s = B.initial(5, {}) as PlantainState;
    expect(run(s, 30000, sense({ arniDx: 99999 })).log.filter((e) => e.kind.startsWith("swing"))).toEqual([]);
  });

  it("phase 2 starts as knee-deep water and no crew yet", () => {
    const s = toPhase2(5);
    expect(s.phase).toBe(2);
  });

  it("the first swing comes `firstMs` into phase 2, then every `everyMs` while Arni keeps the cannon busy", () => {
    const c = plantainCrew(5);
    const s = toPhase2(5);
    const r = run(s, c.firstMs + c.everyMs * 2 + 400);
    const swings = r.log.filter((e) => e.kind.startsWith("swing"));
    expect(swings.length).toBeGreaterThanOrEqual(3);
    expect(swings[0].t).toBeGreaterThanOrEqual(c.firstMs - 200);
    for (let i = 1; i < swings.length; i++) expect(swings[i].t - swings[i - 1].t).toBeGreaterThanOrEqual(c.everyMs - 16);
  });

  it("announces each swing (the voice shouts 'crew') and sends one pirate per swing at difficulty 5", () => {
    const r = run(toPhase2(5), 20000);
    const swings = r.log.filter((e) => e.kind.startsWith("swing"));
    expect(swings.length).toBeGreaterThan(0);
    for (const sw of swings) expect(sw.kind).toBe("swing1");
    expect(r.log.filter((e) => e.kind === "crew")).toHaveLength(swings.length);
  });

  it("he keeps firing while the crew swings in (the cannon never stops in phase 2)", () => {
    const events: string[] = [];
    let s = toPhase2(5);
    for (let t = 0; t < 30000; t += 16) {
      const out = B.step(s, sense(), 16);
      s = out.state;
      events.push(...out.events);
    }
    expect(events.filter((e) => e === "fire").length).toBeGreaterThan(3);
  });

  it("holds the next swing while too many pirates are still on deck", () => {
    const c = plantainCrew(5);
    const full = run(toPhase2(5), 40000, sense({ minions: { pirate: c.max } }));
    expect(full.log.filter((e) => e.kind.startsWith("swing"))).toEqual([]);
    // and goes as soon as one is beaten
    const freed = run(full.s, 400, sense({ minions: { pirate: c.max - 1 } }));
    expect(freed.log.filter((e) => e.kind.startsWith("swing")).length).toBe(1);
  });

  it("no crew in phase 3 (under water) and none once he is beaten", () => {
    let s = toPhase2(5);
    const n = s.cfg.hitsPerPhase;
    for (let i = 0; i < n; i++) s = oneHit(s);
    s = run(s, PLANTAIN.hurtMs + PLANTAIN.warnMs + PLANTAIN.floodMs + 50).s;
    expect(s.phase).toBe(3);
    expect(run(s, 30000).log.filter((e) => e.kind.startsWith("swing"))).toEqual([]);
  });

  it("a harder fight sends crew a bit more often and allows more on deck, inside sane bounds", () => {
    const easy = plantainCrew(1);
    const hard = plantainCrew(15);
    expect(hard.everyMs).toBeLessThan(easy.everyMs);
    expect(hard.max).toBeGreaterThanOrEqual(easy.max);
    for (const d of [1, 5, 10, 15]) {
      const c = plantainCrew(d);
      expect(c.everyMs).toBeGreaterThanOrEqual(4000);
      expect(c.firstMs).toBeGreaterThanOrEqual(1500);
      expect(c.max).toBeGreaterThanOrEqual(2);
      expect(c.max).toBeLessThanOrEqual(3);
    }
    expect(plantainCrew({ difficulty: 7, hard: false })).toEqual(plantainCrew(7));
  });

  it("every swing action names a positive count", () => {
    const acts: BossAction[] = [];
    let s = toPhase2(5);
    for (let t = 0; t < 30000; t += 16) {
      const out = B.step(s, sense(), 16);
      s = out.state;
      acts.push(...out.actions);
    }
    for (const a of acts) if (a.kind === "swingIn") expect(a.count).toBeGreaterThan(0);
  });
});

describe("the rope swing", () => {
  const spec = swingSpec(30 * T, 12 * T, 1);

  it("starts up and to the side, ends hanging straight down just above the deck at the landing spot", () => {
    const a = swingPose(spec, 0);
    const z = swingPose(spec, spec.swingMs);
    expect(a.x).toBeLessThan(spec.pivotX - 100);
    expect(a.y).toBeLessThan(z.y);
    expect(z.x).toBeCloseTo(30 * T, 3);
    expect(z.y + CREW.hangPx + CREW.hoverPx).toBeCloseTo(12 * T, 3);
    expect(z.angle).toBeCloseTo(0, 6);
    expect(z.done).toBe(true);
    expect(a.done).toBe(false);
  });

  it("the rope keeps its length all the way and the swing moves steadily toward the landing", () => {
    let prev = swingPose(spec, 0).x;
    for (let ms = 50; ms <= spec.swingMs; ms += 50) {
      const p = swingPose(spec, ms);
      expect(Math.hypot(p.x - spec.pivotX, p.y - spec.pivotY)).toBeCloseTo(spec.ropeLen, 3);
      expect(p.x).toBeGreaterThanOrEqual(prev - 1e-6);
      prev = p.x;
    }
  });

  it("a swing from the right mirrors one from the left", () => {
    const l = swingSpec(30 * T, 12 * T, 1);
    const r = swingSpec(30 * T, 12 * T, -1);
    const a = swingPose(l, 0);
    const b = swingPose(r, 0);
    expect(a.x - l.pivotX).toBeCloseTo(-(b.x - r.pivotX), 6);
    expect(a.y).toBeCloseTo(b.y, 6);
    expect(a.angle).toBeCloseTo(-b.angle, 6);
  });

  it("clamps time outside the swing", () => {
    expect(swingPose(spec, -50)).toEqual(swingPose(spec, 0));
    expect(swingPose(spec, spec.swingMs + 5000)).toEqual(swingPose(spec, spec.swingMs));
  });

  it("swings in from the side the landing spot is nearer to", () => {
    expect(swingSide(52 * T, 50 * T, 69 * T)).toBe(1);
    expect(swingSide(67 * T, 50 * T, 69 * T)).toBe(-1);
  });
});

describe("where the crew lands in Captain Plantain's arena (w4-5)", () => {
  const level = parseLevel(LEVEL_W4_5);
  const arena = findArena(level)!;
  const bossX = (arena.rex.tx + 0.5) * T;
  const rand = (seq: number[]) => {
    let i = 0;
    return () => seq[i++ % seq.length];
  };

  it("lands on solid deck inside the arena, never over the hold, away from Arni and the Captain", () => {
    const arniX = (arena.leftTx + 3) * T;
    for (const r of [0, 0.2, 0.5, 0.8, 0.99]) {
      const [p] = crewLandings(level, arena, arniX, bossX, 1, rand([r]));
      expect(p, `r=${r}`).toBeDefined();
      expect(p.x).toBeGreaterThan(arena.leftTx * T);
      expect(p.x).toBeLessThan((arena.rightTx + 1) * T);
      expect(p.landY).toBe((arena.floorTy + 1) * T);
      const tx = Math.floor(p.x / T);
      for (const d of [-1, 0, 1]) expect(level.tiles[arena.floorTy + 1][tx + d], `floor under ${tx + d}`).not.toBeNull();
      expect(Math.abs(p.x - arniX)).toBeGreaterThanOrEqual(CREW.arniGapTiles * T);
      expect(Math.abs(p.x - bossX)).toBeGreaterThanOrEqual(CREW.bossGapTiles * T);
    }
  });

  it("spaces several landings apart", () => {
    const ps = crewLandings(level, arena, 60 * T, bossX, 3, rand([0.1, 0.5, 0.9]));
    expect(ps.length).toBe(3);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) expect(Math.abs(ps[i].x - ps[j].x)).toBeGreaterThanOrEqual(2 * T);
  });

  it("finds a spot wherever Arni stands", () => {
    for (let tx = arena.leftTx; tx <= arena.rightTx; tx += 2) {
      const ps = crewLandings(level, arena, (tx + 0.5) * T, bossX, 1, Math.random);
      expect(ps.length, `Arni at ${tx}`).toBe(1);
    }
  });

  it("gives back nothing rather than a spot over a pit when the deck is gone", () => {
    const pit = parseLevel(LEVEL_W4_5.map((r, i) => (i > arena.floorTy ? ".".repeat(r.length) : r)));
    expect(crewLandings(pit, arena, (arena.leftTx + 3) * T, bossX, 2, Math.random)).toEqual([]);
  });
});

describe("a banana pirate", () => {
  const sn = (over: Partial<AiSense> = {}): AiSense => ({ grounded: true, wallAhead: false, wallBehind: false, groundAhead: true, arniDx: 400, arniDy: 0, ...over });
  const step = (s: AiState, ms: number, over: Partial<AiSense> = {}) => stepAi(s, sn(over), ms);

  it("is a one-hit minion, a foe like any other kind, but is not something a level can place", () => {
    expect(enemyMaxHp("pirate")).toBe(1);
    expect(foeWeight("pirate")).toBe(1);
    expect((SPAWNABLE_ENEMIES as readonly string[]).indexOf("pirate")).toBe(-1);
    for (const k of Object.values(SPAWN_CHARS)) expect(k).not.toBe("pirate");
  });

  it("walks toward Arni, whichever way it landed facing", () => {
    expect(step(initialAi("pirate", -1), 16, { arniDx: 400 }).vx).toBeGreaterThan(0);
    expect(step(initialAi("pirate", 1), 16, { arniDx: -400 }).vx).toBeLessThan(0);
  });

  it("stops at the edge of the deck instead of walking into the hold", () => {
    const out = step(initialAi("pirate", 1), 16, { arniDx: 400, groundAhead: false });
    expect(out.vx).toBe(0);
  });

  it("winds up a slash when Arni is in reach (a telegraph), lunges, then catches its breath", () => {
    let s = initialAi("pirate", 1);
    let o = step(s, 16, { arniDx: AI.pirate.slashTiles * T - 10 });
    expect(o.state.mode).toBe("windup");
    expect(o.events).toContain("spotted");
    expect(o.vx).toBe(0);
    s = o.state;
    o = step(s, AI.pirate.windupMs + 20);
    expect(o.state.mode).toBe("charge");
    expect(o.events).toContain("charge");
    expect(o.vx).toBe(AI.pirate.slashSpeed);
    s = o.state;
    o = step(s, AI.pirate.slashMs + 20);
    expect(o.state.mode).toBe("dizzy");
    s = o.state;
    o = step(s, AI.pirate.recoverMs + 20);
    expect(o.state.mode).toBe("walk");
  });

  it("does not slash at an Arni high above or far away", () => {
    expect(step(initialAi("pirate", 1), 16, { arniDx: (AI.pirate.slashTiles + 3) * T }).state.mode).toBe("walk");
    expect(step(initialAi("pirate", 1), 16, { arniDx: 40, arniDy: -3 * T }).state.mode).toBe("walk");
  });

  it("wears a frame for each pose", () => {
    expect(pirateTexture("pirate", "walk")).toBe(PLANTAIN_ART.pirate);
    expect(pirateTexture("pirate", "windup")).toBe(PLANTAIN_ART.pirateSlash);
    expect(pirateTexture("pirate", "charge")).toBe(PLANTAIN_ART.pirateSlash);
    expect(pirateTexture("pirate", "dizzy")).toBe(PLANTAIN_ART.pirate);
    expect(pirateTexture("bunchling", "walk")).toBeNull();
  });
});

describe("the crew's art, goat look and sounds", () => {
  const assetDir = join(__dirname, "../../../public/arni/assets");
  const art = [PLANTAIN_ART.pirate, PLANTAIN_ART.pirateSlash, PLANTAIN_ART.pirateSwing, PLANTAIN_ART.rope];

  it("is listed with a Safari-safe SVG file of the listed size", () => {
    const list = plantainAssetList();
    for (const k of art) {
      const a = list.filter((x) => x.key === k)[0];
      expect(a, k).toBeDefined();
      const path = join(assetDir, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
    }
  });

  it("the three pirate frames share one size (the view keeps its box as the pose changes)", () => {
    const list = plantainAssetList();
    const sizes = [PLANTAIN_ART.pirate, PLANTAIN_ART.pirateSlash, PLANTAIN_ART.pirateSwing].map((k) => list.filter((x) => x.key === k)[0]).map((a) => `${a.width}x${a.height}`);
    expect(new Set(sizes).size).toBe(1);
  });

  it("becomes goats in goat mode, rope included", () => {
    for (const k of art) {
      expect(goatified(k, true), k).not.toBe(k);
      expect(GOAT_SKINS[k], k).toBeDefined();
    }
  });

  it("has recipes and goat bleats for the rope's whoosh and the pirate's slash", () => {
    for (const id of ["ropeSwing", "pirateSlash"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
    }
  });
});
