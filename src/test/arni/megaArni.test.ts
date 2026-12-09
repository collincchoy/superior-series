import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatSkinned } from "../../lib/arni/assets.js";
import { BLEAT_VOICE, bleatFor } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { renderSfx } from "../../lib/arni/audio/synth.js";
import { powerDuration } from "../../lib/arni/buddy.js";
import { NO_UPGRADES } from "../../lib/arni/shop.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { GOAT_SKINS, goatAssetList } from "../../lib/arni/goatArt.js";
import { initialHealth } from "../../lib/arni/health.js";
import { AMBER_CHARS, POWER_UP_KINDS, SPAWN_CHARS, TILE_CHARS, TILE_PROPS } from "../../lib/arni/level/legend.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { MEGA_TEST_LEVEL } from "../../lib/arni/level/levels/megaTestLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { abilitiesInReach, jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { fitBodyX, megaRoomX, megaTooTight } from "../../lib/arni/level/bodyFit.js";
import { rectHitsSolid } from "../../lib/arni/level/collision.js";
import { MEGA_ART, babyPickupSpot, megaArniAssetList, megaBossContact, megaDuration, megaShrinkTo, megaSmashTargets, megaStep } from "../../lib/arni/megaArni.js";
import { bodyFor, type Pose } from "../../lib/arni/player.js";
import {
  CLASSIC_POWERS,
  NEW_POWERS,
  POWER,
  POWER_INFO,
  TIMED_POWERS,
  badgeFraction,
  grantPower,
  hasPower,
  initialPowers,
  lastsWholeLevel,
  loseTimedPowers,
  powerAssetList,
  tickPowers,
} from "../../lib/arni/powerups.js";
import { MEGA } from "../../lib/arni/tuning.js";
import { isPreview } from "../../lib/arni/preview.js";
import { popBaby } from "../../lib/arni/babyArni.js";

const ASSET_DIR = join(__dirname, "../../../public/arni/assets");

describe("the Mega Arni power", () => {
  it("is amber `x`, a transform of its own, and not a movement power", () => {
    expect(POWER_UP_KINDS).toContain("mega");
    expect(AMBER_CHARS.x).toBe("mega");
    expect("x" in TILE_CHARS).toBe(false);
    expect("x" in SPAWN_CHARS).toBe(false);
    expect(POWER_INFO.mega.slot).toBe("transform");
    expect(lastsWholeLevel("mega")).toBe(false);
    expect((NEW_POWERS as readonly string[]).indexOf("mega")).toBe(-1);
    expect((CLASSIC_POWERS as readonly string[]).indexOf("mega")).toBe(-1);
    expect(TIMED_POWERS).toContain("mega");
    const level = parseLevel(["..", "Px", "##"]);
    expect(Object.values(level.amberContents)).toContain("mega");
  });

  it("lasts 10 seconds, then wears off", () => {
    expect(MEGA.durationMs).toBe(10000);
    let p = grantPower(initialPowers(), "mega");
    expect(p.timers.mega).toBe(MEGA.durationMs);
    p = tickPowers(p, MEGA.durationMs - 1);
    expect(hasPower(p, "mega")).toBe(true);
    p = tickPowers(p, 1);
    expect(hasPower(p, "mega")).toBe(false);
  });

  it("is timed, so the plesiosaur perk and the shop upgrade stretch it", () => {
    expect(megaDuration(POWER.durationMs)).toBe(10000);
    expect(megaDuration(powerDuration(null))).toBe(10000);
    expect(megaDuration(powerDuration("longPowers"))).toBeCloseTo(12500);
    expect(megaDuration(powerDuration(null, { ...NO_UPGRADES, longerPowers: true }))).toBeCloseTo(12000);
    const p = grantPower(initialPowers(), "mega", megaDuration(powerDuration("longPowers")));
    expect(p.timers.mega).toBeCloseTo(12500);
  });

  it("ends any other transform: Baby Arni, and the other way round", () => {
    let p = grantPower(initialPowers(), "baby");
    expect(hasPower(p, "baby")).toBe(true);
    p = grantPower(p, "mega");
    expect(hasPower(p, "mega")).toBe(true);
    expect(hasPower(p, "baby")).toBe(false);
    p = grantPower(p, "baby");
    expect(hasPower(p, "baby")).toBe(true);
    expect(hasPower(p, "mega")).toBe(false);
  });

  it("stacks with the movement and SPECIAL powers, which it leaves alone", () => {
    let p = grantPower(grantPower(initialPowers(), "wings"), "jetpack");
    p = grantPower(p, "mega");
    for (const k of ["wings", "jetpack", "mega"] as const) expect(hasPower(p, k), k).toBe(true);
    p = loseTimedPowers(p);
    expect(hasPower(p, "mega")).toBe(false);
    expect(hasPower(p, "wings")).toBe(true);
  });

  it("is invincible-looking in the HUD: the badge ring is full when it starts", () => {
    expect(badgeFraction(MEGA.durationMs, MEGA.durationMs)).toBe(1);
    expect(badgeFraction(MEGA.durationMs / 2, MEGA.durationMs)).toBe(0.5);
    // the default is still v1's 20 s ring
    expect(badgeFraction(POWER.durationMs / 2)).toBe(0.5);
  });

  it("a Baby Arni pop leaves a Mega Arni alone (he's not a baby)", () => {
    const mega = grantPower(initialPowers(), "mega");
    expect(popBaby(mega, initialHealth()).popped).toBe(false);
  });
});

describe("Mega Arni's body", () => {
  it("is exactly twice normal Arni's, in every pose", () => {
    for (const pose of ["stand", "crouch", "slide"] as const) {
      const n = bodyFor(pose);
      expect(bodyFor(pose, false, true)).toEqual({ width: n.width * 2, height: n.height * 2 });
    }
  });

  it("normal and Baby Arni's bodies are untouched (the live game)", () => {
    expect(bodyFor("stand")).toEqual({ width: 44, height: 78 });
    expect(bodyFor("crouch")).toEqual({ width: 60, height: 44 });
    expect(bodyFor("slide")).toEqual({ width: 60, height: 40 });
    expect(bodyFor("stand", true)).toEqual({ width: 30, height: 48 });
    expect(bodyFor("crouch", true)).toEqual({ width: 40, height: 30 });
    expect(bodyFor("stand", false, false)).toEqual(bodyFor("stand"));
  });
});

// A room 5 tiles wide: `roomy` is 3 tiles high (192 px; Mega is 156), `low` 2 (128 px).
const roomy = parseLevel(["#######", "#P....#", "#.....#", "#.....#", "#######"]);
const roomyFloor = 4 * T;
const low = parseLevel(["#######", "#P....#", "#.....#", "#######"]);
const lowFloor = 3 * T;
const stand = MEGA.bodies.stand;

describe("room to be Mega (bodyFit)", () => {
  it("fits in the middle of a roomy space, and the centre stays", () => {
    expect(megaRoomX(roomy, 3.5 * T, roomyFloor)).toBe(3.5 * T);
    expect(megaTooTight(roomy, 3.5 * T, roomyFloor)).toBe(false);
  });

  it("next to a wall he slides clear of it, as long as the gap is wide enough", () => {
    const cx = T + 10;
    const x = megaRoomX(roomy, cx, roomyFloor);
    expect(x).toBe(T + stand.width / 2);
    expect(rectHitsSolid(roomy, (x as number) - stand.width / 2, roomyFloor - stand.height, (x as number) + stand.width / 2, roomyFloor - 1)).toBe(false);
  });

  it("a low ceiling leaves no room: he can't grow there", () => {
    expect(megaRoomX(low, 3.5 * T, lowFloor)).toBeNull();
    expect(megaTooTight(low, 3.5 * T, lowFloor)).toBe(true);
  });

  it("a gap too narrow for his width leaves no room either", () => {
    const slim = parseLevel(["##P##", "##.##", "##.##", "##.##", "#####"]);
    expect(megaRoomX(slim, 2.5 * T, 5 * T)).toBeNull(); // 64 px wide < 88
    expect(fitBodyX(slim, 2.5 * T, 5 * T, stand.width, stand.height)).toBeNull();
  });

  it("a hair of overlap from physics isn't 'too tight', a real squeeze is", () => {
    const flush = T + stand.width / 2;
    expect(megaTooTight(roomy, flush - 3, roomyFloor)).toBe(false);
    expect(megaTooTight(roomy, flush - 30, roomyFloor)).toBe(true);
  });
});

describe("growing and shrinking (megaStep)", () => {
  const mid = 3.5 * T;
  it("with the power and room he grows, on a centre that clears the wall", () => {
    expect(megaStep(roomy, mid, roomyFloor, true, false)).toEqual({ action: "grow", cx: mid });
    expect(megaStep(roomy, T + 10, roomyFloor, true, false)).toEqual({ action: "grow", cx: T + stand.width / 2 });
  });

  it("with the power but no room he waits (the power stays, he stays small)", () => {
    expect(megaStep(low, mid, lowFloor, true, false)).toEqual({ action: "none" });
  });

  it("when he's big and the space gets too tight he shrinks back early", () => {
    expect(megaStep(low, mid, lowFloor, true, true)).toEqual({ action: "shrink" });
    expect(megaStep(roomy, mid, roomyFloor, true, true)).toEqual({ action: "none" });
  });

  it("when the power ends he shrinks", () => {
    expect(megaStep(roomy, mid, roomyFloor, false, true)).toEqual({ action: "shrink" });
    expect(megaStep(roomy, mid, roomyFloor, false, false)).toEqual({ action: "none" });
  });

  it("crouching under a low ceiling is too tight to stay Mega", () => {
    // He's crouched at the mouth of a 2-tile tunnel: Mega can't stand up here.
    expect(megaStep(low, mid, lowFloor, true, true).action).toBe("shrink");
  });
});

describe("shrinking never leaves Arni in a wall", () => {
  const bodyHits = (level: ReturnType<typeof parseLevel>, cx: number, bottom: number, pose: Pose) => {
    const { width, height } = bodyFor(pose);
    return rectHitsSolid(level, cx - width / 2, bottom - height, cx + width / 2, bottom - 1);
  };

  it("keeps his spot and standing pose where normal Arni fits", () => {
    expect(megaShrinkTo(low, 3.5 * T, lowFloor, "stand")).toEqual({ cx: 3.5 * T, pose: "stand" });
  });

  it("in a one-tile tunnel he comes out crouching", () => {
    const tunnel = parseLevel(["#######", "#P....#", "#######"]);
    expect(megaShrinkTo(tunnel, 3.5 * T, 2 * T, "stand")).toEqual({ cx: 3.5 * T, pose: "crouch" });
  });

  it("against a wall he slides clear of it first", () => {
    const spot = megaShrinkTo(roomy, T + 5, roomyFloor, "crouch");
    expect(bodyHits(roomy, spot.cx, roomyFloor, spot.pose)).toBe(false);
  });

  it("every spot in a tight room ends up clear of the walls (stand or crouch)", () => {
    for (const level of [roomy, low]) {
      const floor = level === roomy ? roomyFloor : lowFloor;
      for (let cx = T + 1; cx < 6 * T; cx += 7) {
        for (const pose of ["stand", "crouch"] as const) {
          const spot = megaShrinkTo(level, cx, floor, pose);
          expect(bodyHits(level, spot.cx, floor, spot.pose), `${cx} ${pose}`).toBe(false);
        }
      }
    }
  });
});

describe("what Mega Arni smashes", () => {
  const row = parseLevel(["........", "PXRA%###", "########"]);
  it("crates, boulders, amber and crumbly rock: and nothing else", () => {
    const hits = megaSmashTargets(row, { left: 0, right: 8 * T, top: T, bottom: 2 * T });
    expect(hits.map((h) => h.kind).sort()).toEqual(["amber", "boulder", "crate", "crumble"]);
  });

  it("never terrain: ground, branches, doors, gates, ice, snow, sand, springs, thorns and lava stay", () => {
    const terrain = parseLevel(["#=LG*:I-U^~aXA", "..............", "P............."]);
    const hits = megaSmashTargets(terrain, { left: 0, right: 14 * T, top: 0, bottom: T });
    expect(hits.map((h) => h.kind).sort()).toEqual(["amber", "crate"]);
  });

  it("reaches a few pixels past his body so a block he's pressed against breaks", () => {
    const wall = parseLevel(["PX......", "########"]);
    const arni = { left: -50, right: T - 1, top: 0, bottom: T };
    expect(megaSmashTargets(wall, { ...arni, right: T - MEGA.smashReach - 1 }).length).toBe(0);
    expect(megaSmashTargets(wall, arni).length).toBe(1);
  });

  it("only breakable kinds are smashed: the tile table agrees", () => {
    for (const kind of ["crate", "boulder"] as const) expect(TILE_PROPS[kind].breakable).toBe(true);
    expect(TILE_PROPS.ground.breakable).toBe(false);
  });
});

describe("Mega Arni and a boss", () => {
  it("a stomp is the same stomp: one normal hit, nothing extra", () => {
    expect(megaBossContact("stomp")).toBe("stomp");
    expect(megaBossContact("whip")).toBe("whip");
    expect(megaBossContact("none")).toBe("none");
  });

  it("the boss can't hurt him", () => {
    expect(megaBossContact("hurt")).toBe("none");
  });
});

describe("Mega Arni is never needed", () => {
  it("reachability doesn't count Mega as an ability, even with a Mega amber in reach", () => {
    const level = parseLevel(["......E...", "..........", "..........", "..........", "..........", "..........", "..........", "Px........", "##########"]);
    const reach = jumpReach();
    expect(abilitiesInReach(level, reach).has("mega" as never)).toBe(false);
    expect((NEW_POWERS as readonly string[]).indexOf("mega")).toBe(-1);
  });

  it("an egg only Mega could get to is still reported unreachable", () => {
    const rows = ["......E...", "..........", "..........", "..........", "..........", "..........", "..........", "Px........", "##########"];
    const reach = jumpReach();
    const eggs = (r: string[]) => unreachableThings(parseLevel(r), reach).filter((u) => u.what === "egg");
    expect(eggs(rows)).toHaveLength(1);
    expect(eggs(rows.map((r) => r.replace("x", ".")))).toEqual(eggs(rows));
  });

  it("no level (or sandbox) with a Mega amber has anything that can't be reached without him", () => {
    const defs = [...LEVELS.map((l) => ({ id: l.id, rows: l.rows })), { id: "mega sandbox", rows: MEGA_TEST_LEVEL }];
    for (const def of defs) {
      const level = parseLevel(def.rows);
      if (!Object.values(level.amberContents).includes("mega")) continue;
      expect(unreachableThings(level, jumpReach()), def.id).toEqual([]);
    }
  });
});

describe("the sandbox", () => {
  it("parses with a Mega amber, minions, crates and a low ceiling", () => {
    const level = parseLevel(MEGA_TEST_LEVEL);
    expect(Object.values(level.amberContents)).toContain("mega");
    expect(level.spawns.filter((s) => s.kind === "bunchling" || s.kind === "peelback" || s.kind === "bruiser").length).toBeGreaterThanOrEqual(3);
    expect(level.tiles.some((r) => r.some((k) => k === "crate"))).toBe(true);
    expect(level.spawns.some((s) => s.kind === "nest")).toBe(true);
  });
});

describe("Mega Arni's art", () => {
  const list = megaArniAssetList();

  it("has a stand and a crouch sprite, twice Arni's frame, and a pickup icon in the power list", () => {
    expect(list.map((a) => a.key).sort()).toEqual([MEGA_ART.crouch, MEGA_ART.idle].sort());
    for (const a of list) {
      expect([a.width, a.height]).toEqual([192, 192]);
      expect(existsSync(join(ASSET_DIR, a.file)), a.file).toBe(true);
    }
    expect(powerAssetList().map((a) => a.key)).toContain("powerup-mega");
    for (const a of powerAssetList()) expect(existsSync(join(ASSET_DIR, a.file)), a.file).toBe(true);
  });

  it("is preview-only art: none of it is in the live manifest", () => {
    for (const k of [MEGA_ART.idle, MEGA_ART.crouch, "powerup-mega"]) expect(Object.keys(ASSETS), k).not.toContain(k);
  });

  it("is old-Safari-safe SVG with a glow", () => {
    for (const a of list) {
      const svg = readFileSync(join(ASSET_DIR, a.file), "utf8");
      expect(svg, a.file).not.toMatch(/<filter|var\(--|<style|mix-blend|<foreignObject|<mask/);
      expect(svg, a.file).toMatch(/radialGradient/);
      expect(svg, a.file).toMatch(/viewBox="0 0 192 192"/);
    }
  });

  it("in goat mode he's a giant goat Arni, in the same frame", () => {
    for (const a of list) {
      const goatKey = GOAT_SKINS[a.key];
      expect(goatKey, a.key).toBeDefined();
      const goat = goatAssetList().filter((g) => g.key === goatKey)[0];
      expect(goat, a.key).toBeDefined();
      expect([goat.width, goat.height]).toEqual([192, 192]);
      expect(existsSync(join(ASSET_DIR, goat.file)), goat.file).toBe(true);
      const svg = readFileSync(join(ASSET_DIR, goat.file), "utf8");
      expect(svg).toMatch(/viewBox="0 0 192 192"/);
      expect(svg).not.toMatch(/<filter|var\(--|<style|mix-blend|<foreignObject|<mask/);
      const s = goatSkinned(a, true);
      expect(s.key).toBe(a.key);
      expect(s.file).toBe(goat.file);
      expect(goatSkinned(a, false).file).toBe(a.file);
    }
  });
});

describe("Mega Arni's sounds", () => {
  it("grow, stomp and shrink each have a recipe that renders, and a bleat in goat mode", () => {
    for (const id of ["megaGrow", "megaStomp", "megaShrink"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(renderSfx(SFX[id], 22050).length, id).toBeGreaterThan(0);
      expect(BLEAT_VOICE[id], id).toBeDefined();
      expect(renderSfx(bleatFor(id), 22050).length, id).toBeGreaterThan(0);
    }
  });
});

describe("flag off: the live game is unchanged", () => {
  it("v1's powers, their timers and the badge ring are the same", () => {
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    expect([...NEW_POWERS]).toEqual(["wings", "claws", "jetpack", "dig", "iceBreath", "fins", "baby"]);
    for (const k of CLASSIC_POWERS) {
      expect(grantPower(initialPowers(), k).timers[k]).toBe(20000);
      expect(lastsWholeLevel(k)).toBe(false);
    }
    expect(badgeFraction(20000)).toBe(1);
    expect(badgeFraction(5000)).toBe(0.25);
    expect(badgeFraction(-5)).toBe(0);
    expect(POWER.durationMs).toBe(20000);
  });

  it("the amber letter is only in the preview-only parser table's new row; no live level uses it", () => {
    for (const def of LEVELS.slice(0, 10)) expect(Object.values(parseLevel(def.rows).amberContents), def.id).not.toContain("mega");
    expect(typeof isPreview).toBe("function");
  });

  it("grantPower still ends only same-slot, same-lifetime powers for the old kinds", () => {
    // v1: a fire roar over a jet pack keeps the jet pack; a second transform rule only touches transforms.
    let p = grantPower(initialPowers(), "jetpack");
    p = grantPower(p, "fire");
    expect(hasPower(p, "jetpack")).toBe(true);
    expect(hasPower(p, "fire")).toBe(true);
    p = grantPower(p, "dig"); // a level-long SPECIAL replaces everything in the SPECIAL slot, as before
    expect(hasPower(p, "jetpack")).toBe(false);
    expect(hasPower(p, "fire")).toBe(false);
    expect(hasPower(p, "dig")).toBe(true);
  });
});

describe("review round 1", () => {
  it("growing while crouched or sliding next to a wall clears the wall (crouch and slide are wider)", () => {
    for (const pose of ["crouch", "slide"] as const) {
      const w = MEGA.bodies[pose].width;
      const step = megaStep(roomy, T + 10, roomyFloor, true, false, pose);
      expect(step.action, pose).toBe("grow");
      const cx = (step as { cx: number }).cx;
      expect(cx - w / 2, pose).toBeGreaterThanOrEqual(T);
      expect(rectHitsSolid(roomy, cx - w / 2, roomyFloor - MEGA.bodies[pose].height, cx + w / 2, roomyFloor - 1), pose).toBe(false);
    }
    // standing is unchanged
    expect(megaStep(roomy, T + 10, roomyFloor, true, false)).toEqual({ action: "grow", cx: T + stand.width / 2 });
  });

  it("picking Mega up as Baby Arni needs somewhere for normal Arni: a mouse-hole-only room doesn't have it", () => {
    expect(babyPickupSpot(roomy, 3.5 * T, roomyFloor, false)).toEqual({ cx: 3.5 * T, bottom: roomyFloor, pose: "stand" });
    expect(babyPickupSpot(roomy, 3.5 * T, roomyFloor, true)).toEqual({ cx: 3.5 * T, bottom: roomyFloor, pose: "stand" });
    const sealed = parseLevel(["##########", "#P...#...#", "#....O...#", "#....#...#", "##########"]);
    expect(babyPickupSpot(sealed, 7.5 * T, 4 * T, true)).toBeNull();
    expect(babyPickupSpot(sealed, 7.5 * T, 4 * T, false)).not.toBeNull(); // normal Arni isn't affected
  });

  it("doesn't smash what he stands on: a crate bridge survives, side crates don't", () => {
    const bridge = parseLevel(["P.........", "XXXXXXXXXX", "##########"]);
    const feet = { left: 2 * T, right: 2 * T + 88, top: -100, bottom: T };
    expect(megaSmashTargets(bridge, feet)).toEqual([]);
    const wall = parseLevel(["PX", "##"]);
    expect(megaSmashTargets(wall, { left: 0, right: T - 4, top: -100, bottom: T }).map((t) => t.kind)).toEqual(["crate"]);
  });

  it("a body sunk 2-4 px into a crate floor still doesn't smash it", () => {
    const bridge = parseLevel(["P.........", "XXXXXXXXXX", "##########"]);
    for (const sink of [2, 3, 4]) expect(megaSmashTargets(bridge, { left: 2 * T, right: 2 * T + 88, top: -100, bottom: T + sink }), String(sink)).toEqual([]);
  });

  it("skips transform ambers (Baby and Mega) in the side smash, but smashes the others", () => {
    const row = parseLevel(["PxrAh", "#####"]);
    const kinds = megaSmashTargets(row, { left: 0, right: 5 * T, top: 0, bottom: T }).map((t) => `${t.tx}`);
    expect(kinds).toEqual(["3", "4"]);
  });

  it("reuses the array it's given", () => {
    const row = parseLevel(["PX", "##"]);
    const out: unknown[] = [1, 2, 3];
    const r = megaSmashTargets(row, { left: 0, right: T - 4, top: 0, bottom: T }, out as never);
    expect(r).toBe(out);
    expect(r).toHaveLength(1);
  });
});
