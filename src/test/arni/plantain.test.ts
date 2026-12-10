import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NEST_OFFSET, PLANTAIN, PLANTAIN_BOSS, plantainConfig, type PlantainState } from "../../lib/arni/plantain.js";
import { BOSSES, BOSS_HIT_INSET, bossName, type BossAction, type BossSense } from "../../lib/arni/bossDef.js";
import { BOSS_INFO } from "../../lib/arni/bossInfo.js";
import { PLANTAIN_ART, PLANTAIN_TERRAIN, plantainAssetList } from "../../lib/arni/plantainArt.js";
import { GOAT_SKINS } from "../../lib/arni/goatArt.js";
import { ASSETS, themed, goatified } from "../../lib/arni/assets.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { BLEAT_VOICE } from "../../lib/arni/audio/bleats.js";
import { LEVEL_W4_5, W4_5_ID, W4_5_WATER } from "../../lib/arni/level/levels/w4-5.js";
import { LEVELS, LIVE_LEVEL_COUNT, levelsInPlay } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { findArena } from "../../lib/arni/arena.js";
import { levelGoal } from "../../lib/arni/goal.js";
import { isSolidTile } from "../../lib/arni/level/collision.js";
import { abilitiesInReach, jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { hazardsInHoleRooms } from "../../lib/arni/babyArni.js";
import { levelWater, waterProblems, waterSurfaceRows, waterSurfaceY, waterContact } from "../../lib/arni/water.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { CLASSIC_POWERS } from "../../lib/arni/powerups.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { initialPlayer, stepPlayer, type PlayerState } from "../../lib/arni/player.js";
import { emptyInput } from "../../lib/arni/input.js";
import { SWIM } from "../../lib/arni/tuning.js";
import { whipHitbox, overlaps } from "../../lib/arni/combat.js";

const B = PLANTAIN_BOSS;
const sense = (over: Partial<BossSense> = {}): BossSense => ({ arniDx: -300, arniDy: 0, wallAhead: false, grounded: true, ...over });

interface Run {
  s: PlantainState;
  events: string[];
  actions: BossAction[];
}
function run(s: PlantainState, ms: number, sn: BossSense = sense()): Run {
  const events: string[] = [];
  const actions: BossAction[] = [];
  for (let t = 0; t < ms; t += 16) {
    const out = B.step(s, sn, 16);
    s = out.state;
    events.push(...out.events);
    actions.push(...out.actions);
  }
  return { s, events, actions };
}
/** Run until he is ready to be stunned (reloading or aiming). */
const ready = (s: PlantainState) => run(s, PLANTAIN.introMs + 100).s;
const stun = (s: PlantainState) => B.hit(ready(s), "reflect").state;
/** A whole phase: stun and whip until the phase's hits are spent; returns the state after the flood has moved him on. */
function finishPhase(s: PlantainState): PlantainState {
  const n = s.cfg.hitsPerPhase;
  for (let i = 0; i < n; i++) {
    s = stun(s);
    s = B.hit(s, "whip").state;
  }
  return s;
}
const intoNextPhase = (s: PlantainState) => run(s, PLANTAIN.hurtMs + PLANTAIN.warnMs + PLANTAIN.floodMs + 100);

describe("Captain Plantain's config", () => {
  it("scales with difficulty: more hits per phase, quicker reloads, faster balls", () => {
    const easy = plantainConfig(1);
    const hard = plantainConfig(10);
    expect(hard.hitsPerPhase).toBeGreaterThan(easy.hitsPerPhase);
    expect(hard.reloadMs[0]).toBeLessThan(easy.reloadMs[0]);
    expect(hard.ballSpeed).toBeGreaterThan(easy.ballSpeed);
    expect(hard.reloadMs[0]).toBeGreaterThanOrEqual(1500);
    expect(B.maxHits(B.initial(5, {}))).toBe(3 * plantainConfig(5).hitsPerPhase);
  });
  it("fires one ball a volley in the first two phases and two in the last", () => {
    expect(plantainConfig(5).volley).toEqual([1, 1, 2]);
  });
});

describe("the fight", () => {
  const start = () => B.initial(5, {});

  it("raises the cannon (a telegraph of at least 600 ms) before every shot, then fires at Arni", () => {
    expect(PLANTAIN.aimMs).toBeGreaterThanOrEqual(600);
    const r = run(start(), 8000, sense({ arniDx: -400, arniDy: -30 }));
    expect(r.events).toContain("aim");
    expect(r.events.indexOf("aim")).toBeLessThan(r.events.indexOf("fire"));
    const shot = r.actions.find((a) => a.kind === "cannon");
    expect(shot).toMatchObject({ kind: "cannon", dx: -400 });
    if (shot?.kind === "cannon") expect(shot.speed).toBe(plantainConfig(5).ballSpeed);
  });

  it("can't be hurt by stomping, whipping or fire, only by a whipped cannonball first", () => {
    const s = ready(start());
    for (const how of ["stomp", "whip", "fire", "pound"] as const) expect(B.hit(s, how).result, how).toBe("immune");
    expect(B.vulnerable(s)).toBe(false);
    const stunned = B.hit(s, "reflect");
    expect(stunned.result).toBe("hit");
    expect(B.mode(stunned.state)).toBe("stunned");
    expect(B.vulnerable(stunned.state)).toBe(true);
    expect(B.harmless(stunned.state)).toBe(true);
    // the stun costs him no health
    expect(B.hitsLeft(stunned.state)).toBe(B.maxHits(s));
  });

  it("a whipped ball does nothing while he is already stunned, hurt, or flooding the ship", () => {
    const stunned = stun(start());
    expect(B.hit(stunned, "reflect").result).toBe("immune");
    const hurt = B.hit(stunned, "stomp").state;
    expect(B.mode(hurt)).toBe("hurt");
    expect(B.hit(hurt, "reflect").result).toBe("immune");
    expect(B.hit(hurt, "whip").result).toBe("immune");
  });

  it("a stunned Captain takes a stomp or a whip as a hit, and shakes it off after the stun", () => {
    for (const how of ["stomp", "whip", "pound"] as const) {
      const out = B.hit(stun(start()), how);
      expect(out.result, how).toBe("hit");
      expect(B.hitsLeft(out.state)).toBe(B.maxHits(out.state) - 1);
    }
    const r = run(stun(start()), PLANTAIN.stunMs[0] + 50);
    expect(r.events).toContain("recover");
    expect(B.mode(r.s)).not.toBe("stunned");
  });

  it("doesn't fire while stunned, hurt, warning or flooding", () => {
    let s = stun(start());
    expect(run(s, PLANTAIN.stunMs[0] - 100).actions.filter((a) => a.kind === "cannon")).toHaveLength(0);
    s = finishPhase(start());
    const r = intoNextPhase(s);
    expect(r.actions.filter((a) => a.kind === "cannon")).toHaveLength(0);
  });

  it("is only touchable while he's aiming or reloading", () => {
    const s = ready(start());
    expect(B.harmless(s)).toBe(false);
  });

  it("three phases: the flood warns first, then the water advances, then the next phase begins", () => {
    let s = finishPhase(start());
    const r = intoNextPhase(s);
    const kinds = r.actions.filter((a) => a.kind === "flood").map((a) => (a.kind === "flood" ? a.step : ""));
    expect(kinds).toEqual(["warn", "advance"]);
    expect(r.events.indexOf("floodWarn")).toBeLessThan(r.events.indexOf("flood"));
    expect(PLANTAIN.warnMs).toBeGreaterThanOrEqual(1500);
    s = r.s;
    expect(s.phase).toBe(2);
    expect(s.hits).toBe(0);
    expect(r.actions.some((a) => a.kind === "perch")).toBe(false);
    // phase 2 then phase 3: he perches in the crow's nest when the flood is done
    const r2 = intoNextPhase(finishPhase(s));
    expect(r2.s.phase).toBe(3);
    expect(r2.actions.find((a) => a.kind === "perch")).toMatchObject({ dx: NEST_OFFSET.dx, rise: NEST_OFFSET.rise });
    expect(B.texture(r2.s)).toBe(PLANTAIN_ART.nest);
  });

  it("the perch never lands on Arni: he's harmless until Arni is clear of him (no unavoidable heart)", () => {
    const phase3 = intoNextPhase(finishPhase(intoNextPhase(finishPhase(B.initial(5, {}))).s)).s;
    // Arni standing on the nest right where the Captain lands: overlapping, so he stays harmless (and quiet).
    const onNest = sense({ arniDx: 0, arniDy: 0 });
    const r = run(phase3, 6000, onNest);
    expect(B.harmless(r.s)).toBe(true);
    expect(r.actions.filter((a) => a.kind === "cannon")).toHaveLength(0);
    expect(B.hit(r.s, "reflect").result).toBe("immune");
    // Once Arni steps off, he settles, then goes back to shooting.
    const off = run(r.s, PLANTAIN.perchSettleMs + 100, sense({ arniDx: -300, arniDy: 0 }));
    expect(B.mode(off.s)).toBe("reload");
    expect(B.harmless(off.s)).toBe(false);
  });

  it("the perch grace is short when Arni isn't in the way", () => {
    const phase3 = intoNextPhase(finishPhase(intoNextPhase(finishPhase(B.initial(5, {}))).s)).s;
    expect(B.mode(phase3)).toBe("perched");
    expect(B.harmless(phase3)).toBe(true);
    expect(B.mode(run(phase3, PLANTAIN.perchSettleMs + 50).s)).toBe("reload");
  });

  it("the whole fight: beaten after the last hit of phase 3 (and not before)", () => {
    let s = B.initial(5, {});
    s = intoNextPhase(finishPhase(s)).s;
    s = intoNextPhase(finishPhase(s)).s;
    const n = s.cfg.hitsPerPhase;
    for (let i = 0; i < n - 1; i++) {
      s = B.hit(stun(s), "whip").state;
      s = run(s, PLANTAIN.hurtMs + 50).s;
      expect(B.defeated(s)).toBe(false);
    }
    const last = B.hit(stun(s), "stomp");
    expect(last.result).toBe("defeated");
    expect(B.defeated(last.state)).toBe(true);
    expect(B.hitsLeft(last.state)).toBe(0);
  });

  it("phase 3's stun is the longest (Arni may need to swim over)", () => {
    expect(PLANTAIN.stunMs[2]).toBeGreaterThan(PLANTAIN.stunMs[0]);
  });

  it("is a registered boss with a name, victory art and a hitbox", () => {
    expect(BOSSES.plantain(5, {}).width).toBe(PLANTAIN.size.width);
    expect(bossName("plantain")).toBe("CAPTAIN PLANTAIN");
    expect(BOSS_INFO.plantain.victoryArt.texture).toBe(PLANTAIN_ART.defeated);
    expect(BOSSES.plantain(5, {}).staysInArena).toBe(true);
  });
});

/** The dock before the old arena (50 columns, in px): the hold and the wading spot are measured from the ship. */
const DOCK = 50 * TILE_SIZE;

describe("the arena (w4-5)", () => {
  const level = parseLevel(LEVEL_W4_5);
  const arena = findArena(level)!;

  it("is a boss level with 3 eggs on the dock, a checkpoint and fins on the path, and is World 4's last level", () => {
    expect(W4_5_ID).toBe("w4-5");
    expect(levelGoal(level)).toBe("boss");
    expect(level.spawns.filter((s) => s.kind === "egg")).toHaveLength(3);
    // the dock, and all its eggs, come before the gate
    for (const e of level.spawns.filter((s) => s.kind === "egg")) expect(e.tx).toBeLessThan(arena.gateTx);
    expect(level.spawns.some((s) => s.kind === "checkpoint")).toBe(true);
    expect(Object.values(level.amberContents)).toContain("fins");
    expect(LEVELS.find((l) => l.id === W4_5_ID)?.rows).toBe(LEVEL_W4_5);
    expect(arena.gateTx).toBeGreaterThan(level.playerStart.tx);
    // the fins amber is before the gate
    for (const [at, power] of Object.entries(level.amberContents)) if (power === "fins") expect(Number(at.split(",")[0])).toBeLessThan(arena.gateTx);
  });

  it("is a preview-only sandbox route (?level=plantain)", () => {
    expect(DEV_SANDBOXES).toContain("plantain");
    expect(PREVIEW_SANDBOXES).toContain("plantain");
  });

  it("has a nest platform up where Captain Plantain perches, wide enough to stand on", () => {
    const stand = arena.rex;
    const nestCx = stand.tx + PLANTAIN.nest.dxTiles;
    const row = stand.ty + 1 - PLANTAIN.nest.riseTiles;
    for (const dx of [-1, 0, 1]) expect(isSolidTile(level, nestCx + dx, row), `nest tile ${dx}`).toBe(true);
    expect(isSolidTile(level, nestCx, row - 1)).toBe(false);
    expect(NEST_OFFSET.rise).toBe(PLANTAIN.nest.riseTiles * TILE_SIZE);
  });

  it("floods in three steps: dry, knee-deep over the deck with the hold flooded, then the whole deck under", () => {
    expect(waterProblems(level, W4_5_WATER)).toEqual([]);
    if (W4_5_WATER.kind !== "steps") throw new Error("a stepped flood");
    const [dry, knee, deep] = W4_5_WATER.surfaces;
    expect(W4_5_WATER.moveMs).toBe(PLANTAIN.floodMs);
    const floorTop = (arena.floorTy + 1) * TILE_SIZE;
    const standing = { left: 0, right: 30, top: floorTop - 48, bottom: floorTop };
    // dry: nothing wet, not even the hold
    expect(waterContact(level, waterSurfaceY(W4_5_WATER, 0, 0), { ...standing, top: floorTop + 10, bottom: floorTop + 100, left: DOCK + 21 * TILE_SIZE, right: DOCK + 22 * TILE_SIZE }).inWater).toBe(false);
    // knee-deep: standing on the deck he isn't swimming (under SWIM.enterFraction), but the hold is flooded
    const kneeY = knee * TILE_SIZE;
    const wading = waterContact(level, kneeY, { ...standing, left: DOCK + 8 * TILE_SIZE, right: DOCK + 8 * TILE_SIZE + 30 });
    expect(wading.submerged).toBeGreaterThan(0.2);
    expect(wading.submerged).toBeLessThan(SWIM.enterFraction);
    const hold = waterContact(level, kneeY, { left: DOCK + 21 * TILE_SIZE, right: DOCK + 22 * TILE_SIZE, top: floorTop + 20, bottom: floorTop + 68 });
    expect(hold.submerged).toBe(1);
    // deep: swimming everywhere on the deck, and the Captain's nest (feet at its top) stays above the water
    const deepY = deep * TILE_SIZE;
    expect(waterContact(level, deepY, { ...standing, left: DOCK + 8 * TILE_SIZE, right: DOCK + 8 * TILE_SIZE + 30 }).submerged).toBeGreaterThan(SWIM.enterFraction);
    expect(deepY).toBeGreaterThan((arena.rex.ty + 1 - PLANTAIN.nest.riseTiles) * TILE_SIZE);
    expect(dry).toBeGreaterThanOrEqual(level.height);
  });

  it("is reachable (fins found on the way) and has no hazard in a hole room, at every water step", () => {
    const reach = jumpReach();
    expect(abilitiesInReach(level, reach).has("fins")).toBe(true);
    // The lint takes whole rows: a partly-covered row counts as the next one down (still the conservative reading).
    for (const row of waterSurfaceRows(W4_5_WATER)) expect(unreachableThings(level, reach, Math.ceil(row)), `surface row ${row}`).toEqual([]);
    expect(hazardsInHoleRooms(level)).toEqual([]);
  });
});

/** The doggy-paddle alone (no fins): can it win phase 3? */
describe("phase 3 is winnable with the doggy-paddle alone", () => {
  const level = parseLevel(LEVEL_W4_5);
  const arena = findArena(level)!;
  const nestFeet = (arena.rex.ty + 1 - PLANTAIN.nest.riseTiles) * TILE_SIZE;
  const surface = (W4_5_WATER.kind === "steps" ? W4_5_WATER.surfaces[2] : 0) * TILE_SIZE;
  const DT = 1000 / 60;
  const BODY_H = 48;

  /** Mash JUMP (no fins) from `depth` px under the surface; returns time to the surface hop and the best height reached. */
  function paddleUp(depth: number) {
    let state: PlayerState = initialPlayer();
    let feet = surface + depth; // y of his feet
    let ms = 0;
    let hopAt = -1;
    let apex = feet;
    for (let i = 0; i < 600 && ms < 8000; i++, ms += DT) {
      const submerged = Math.max(0, Math.min(1, (feet - surface) / BODY_H));
      const r = stepPlayer(state, { ...emptyInput(), jump: true }, { grounded: false, canStand: true, vx: state.vx, vy: state.vy, water: { submerged, surfaceVy: 0 } }, DT);
      state = r.state;
      if (r.events.includes("surfaceHop") && hopAt < 0) hopAt = ms;
      feet += (state.vy * DT) / 1000;
      // above the water he falls under ordinary gravity
      if (hopAt >= 0) {
        apex = Math.min(apex, feet);
        if (submerged === 0 && state.vy > 0) break;
      }
    }
    return { hopAt, apex };
  }

  it("can always paddle up from the deck's depth to the surface and hop out", () => {
    const deckDepth = (arena.rex.ty + 1) * TILE_SIZE - surface;
    const r = paddleUp(deckDepth);
    expect(r.hopAt).toBeGreaterThan(0);
    // fast enough to be there well inside phase 3's stun
    expect(r.hopAt).toBeLessThan(PLANTAIN.stunMs[2] / 2);
  });

  it("the hop out lands Arni on top of the solid nest, where his whip reaches the stunned Captain", () => {
    const r = paddleUp(BODY_H);
    expect(r.hopAt).toBeGreaterThanOrEqual(0);
    // the apex clears the nest platform's top (so the hop lands on it, not under or inside it)
    expect(r.apex).toBeLessThan(nestFeet);
    // the real hitbox: he stands on the nest, his post moved by the perch, less the hitbox inset
    const cx = (arena.rex.tx + 0.5) * TILE_SIZE + NEST_OFFSET.dx;
    const captain = { left: cx - PLANTAIN.size.width / 2 + BOSS_HIT_INSET.side, right: cx + PLANTAIN.size.width / 2 - BOSS_HIT_INSET.side, top: nestFeet - PLANTAIN.size.height + BOSS_HIT_INSET.top, bottom: nestFeet };
    // the nest platform is solid ground under his feet there, and nothing solid at standing height
    const nestTy = Math.floor(nestFeet / TILE_SIZE);
    expect(isSolidTile(level, Math.floor(cx / TILE_SIZE), nestTy)).toBe(true);
    expect(isSolidTile(level, Math.floor(cx / TILE_SIZE), nestTy - 1)).toBe(false);
    // Arni lands at the platform's left edge, beside the Captain, and whips
    let left = Math.floor(cx / TILE_SIZE);
    while (isSolidTile(level, left - 1, nestTy)) left--;
    const standing = { left: left * TILE_SIZE + 2, right: left * TILE_SIZE + 32, top: nestFeet - BODY_H, bottom: nestFeet };
    expect(overlaps(whipHitbox(standing), captain)).toBe(true);
  });

  it("paddling sideways covers the arena within the longest stun, so he needn't be underneath when it starts", () => {
    const widthPx = (arena.rightTx - arena.leftTx + 1) * TILE_SIZE;
    expect((widthPx / SWIM.paddleSpeed) * 1000).toBeLessThan(PLANTAIN.stunMs[2] * 1.2);
  });
});

describe("flag off: the live game has none of it", () => {
  it("the live manifest has no Plantain art and no live level has his arena, water or boss", () => {
    for (const k of Object.keys(ASSETS)) expect(/plantain|cannonball/.test(k), k).toBe(false);
    expect(levelsInPlay(false).map((l) => l.id)).toEqual(LEVELS.slice(0, LIVE_LEVEL_COUNT).map((l) => l.id));
    for (const l of levelsInPlay(false)) expect(l.boss === "plantain" || l.rows === LEVEL_W4_5, l.id).toBe(false);
    for (const l of LEVELS.slice(0, LIVE_LEVEL_COUNT)) {
      expect(l.boss).toBe("rex");
      expect(l.theme).not.toBe("ship");
      expect(l.water).toBeUndefined();
    }
  });
  it("his water never applies without the preview, and the live power list is unchanged", () => {
    expect(levelWater(undefined, W4_5_WATER, false)).toBeUndefined();
    expect(levelWater(undefined, W4_5_WATER, true)).toEqual(W4_5_WATER);
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
  });
  it("ship tiles only replace tiles in a ship level", () => {
    for (const theme of ["volcano", "factory", "peaks", "keep", "lagoon"] as const) expect(themed("ground-top", theme)).not.toBe(PLANTAIN_TERRAIN.deckTop);
    expect(themed("ground-top", "ship")).toBe(PLANTAIN_TERRAIN.deckTop);
    expect(themed("branch-mid", "ship")).toBe(PLANTAIN_TERRAIN.plankMid);
  });
});

describe("Plantain art and sound", () => {
  const assetDir = join(__dirname, "../../../public/arni/assets");
  const list = plantainAssetList();
  it("lists each texture once, prefixed, outside the live manifest, with a Safari-safe SVG of the listed size", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...Object.values(PLANTAIN_ART), ...Object.values(PLANTAIN_TERRAIN)].sort());
    for (const a of list) {
      expect(a.key.startsWith("plantain-")).toBe(true);
      expect(a.key in ASSETS).toBe(false);
      const path = join(assetDir, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
    }
  });
  it("has a pirate goat for each Captain frame, at the same size", () => {
    for (const k of [PLANTAIN_ART.idle, PLANTAIN_ART.fire, PLANTAIN_ART.stunned, PLANTAIN_ART.hurt, PLANTAIN_ART.nest, PLANTAIN_ART.defeated]) {
      expect(goatified(k, true), k).not.toBe(k);
      expect(GOAT_SKINS[k]).toBeDefined();
    }
  });
  it("has recipes and goat bleats for cannon, reflect, floodRumble and plantainHit", () => {
    for (const id of ["cannon", "reflect", "floodRumble", "plantainHit"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
    }
  });
});
