import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatSkinned } from "../../lib/arni/assets.js";
import { BABY_ART, HOLE_HINT, babyArniAssetList, holeHintDue, hazardsInHoleRooms, popBaby, pushOutOfTight } from "../../lib/arni/babyArni.js";
import { BLEAT_VOICE, bleatFor } from "../../lib/arni/audio/bleats.js";
import { SFX } from "../../lib/arni/audio/sfx.js";
import { renderSfx } from "../../lib/arni/audio/synth.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { hatAnchor, hatScale, HATS, trailAnchor } from "../../lib/arni/cosmetics.js";
import { GOAT_ART, GOAT_SKINS, goatAssetList } from "../../lib/arni/goatArt.js";
import { initialHealth } from "../../lib/arni/health.js";
import { emptyInput, type PlayerInput } from "../../lib/arni/input.js";
import { climbableWall, isSolidTile, rectHitsSolid } from "../../lib/arni/level/collision.js";
import { AMBER_CHARS, POWER_UP_KINDS, SPAWN_CHARS, TILE_CHARS, TILE_KINDS, TILE_PROPS } from "../../lib/arni/level/legend.js";
import { LAGOON_TEST_DEF, LAGOON_TEST_LEVEL } from "../../lib/arni/level/levels/lagoonTestLevel.js";
import { LEVELS } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { abilitiesInReach, babyReach, glideRatio, jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { applyBounce, applySpring, bodyFor, initialPlayer, stepPlayer, type PlayerEnv, type PlayerState } from "../../lib/arni/player.js";
import {
  CLASSIC_POWERS,
  NEW_POWERS,
  POWER_INFO,
  TIMED_POWERS,
  grantPower,
  hasPower,
  initialPowers,
  loseTimedPowers,
  lastsWholeLevel,
  powerAssetList,
  tickPowers,
} from "../../lib/arni/powerups.js";
import { BABY, TUNING } from "../../lib/arni/tuning.js";

const DT = 1000 / 60;
const ASSET_DIR = join(__dirname, "../../../public/arni/assets");

describe("the Baby Arni power", () => {
  it("is a level-long transform with an unused amber letter and its own pickup kind", () => {
    expect(NEW_POWERS).toContain("baby");
    expect(POWER_UP_KINDS).toContain("baby");
    expect(POWER_INFO.baby.slot).toBe("transform");
    expect(lastsWholeLevel("baby")).toBe(true);
    const letters = Object.entries(AMBER_CHARS).filter(([, v]) => v === "baby").map(([k]) => k);
    expect(letters).toHaveLength(1);
    expect(letters[0] in TILE_CHARS).toBe(false);
    expect(letters[0] in SPAWN_CHARS).toBe(false);
    expect(letters[0]).not.toBe("P");
    const level = parseLevel(["..", `P${letters[0]}`, "##"]);
    expect(Object.values(level.amberContents)).toContain("baby");
  });

  it("lasts until the level ends: it never wears off, and losing the last heart doesn't take it", () => {
    let p = grantPower(initialPowers(), "baby");
    expect(hasPower(p, "baby")).toBe(true);
    p = tickPowers(p, 10 * 60 * 1000);
    expect(hasPower(p, "baby")).toBe(true);
    expect(hasPower(loseTimedPowers(p), "baby")).toBe(true);
  });

  it("stacks with the movement and SPECIAL powers", () => {
    let p = grantPower(initialPowers(), "fins");
    p = grantPower(p, "jetpack");
    p = grantPower(p, "baby");
    for (const k of ["fins", "jetpack", "baby"] as const) expect(hasPower(p, k), k).toBe(true);
  });

  it("picking up a transform ends any other transform (tested with a stand-in second transform)", () => {
    const original = POWER_INFO.dig;
    // A stand-in for Mega Arni, which comes later: dig claws, pretending to be a transform.
    POWER_INFO.dig = { slot: "transform" };
    try {
      let p = grantPower(initialPowers(), "baby");
      expect(hasPower(p, "baby")).toBe(true);
      p = grantPower(p, "dig");
      expect(hasPower(p, "dig")).toBe(true);
      expect(hasPower(p, "baby")).toBe(false);
      p = grantPower(p, "baby");
      expect(hasPower(p, "baby")).toBe(true);
      expect(hasPower(p, "dig")).toBe(false);
    } finally {
      POWER_INFO.dig = original;
    }
  });

  it("a hit turns him back into normal Arni: no heart lost, a short blink, and a pop", () => {
    const powers = grantPower(grantPower(initialPowers(), "baby"), "fins");
    const health = initialHealth();
    const r = popBaby(powers, health);
    expect(r.popped).toBe(true);
    expect(hasPower(r.powers, "baby")).toBe(false);
    expect(hasPower(r.powers, "fins")).toBe(true); // everything else stays
    expect(r.health.hearts).toBe(health.hearts);
    expect(r.health.invulnMs).toBe(BABY.popInvulnMs);
    expect(BABY.popInvulnMs).toBeGreaterThan(0);
    expect(BABY.popInvulnMs).toBeLessThan(TUNING.invulnMs); // a short blink
  });

  it("a hit while the blink is still running changes nothing, and normal Arni's hit isn't a pop", () => {
    const baby = grantPower(initialPowers(), "baby");
    const blinking = { ...initialHealth(), invulnMs: 300 };
    const r = popBaby(baby, blinking);
    expect(r.popped).toBe(false);
    expect(hasPower(r.powers, "baby")).toBe(true);
    expect(popBaby(initialPowers(), initialHealth()).popped).toBe(false);
  });
});

describe("the BABY tuning", () => {
  it("is smaller in every pose", () => {
    for (const pose of ["stand", "crouch", "slide"] as const) {
      const n = bodyFor(pose);
      const b = bodyFor(pose, true);
      expect(b.width, pose).toBeLessThan(n.width);
      expect(b.height, pose).toBeLessThan(n.height);
    }
    expect(bodyFor("stand", true).height).toBeLessThan(TILE_SIZE); // fits a one-tile gap
  });

  it("a normal Arni's bodies are untouched (the live game)", () => {
    expect(bodyFor("stand")).toEqual({ width: 44, height: 78 });
    expect(bodyFor("crouch")).toEqual({ width: 60, height: 44 });
    expect(bodyFor("slide")).toEqual({ width: 60, height: 40 });
    expect(bodyFor("stand", false)).toEqual(bodyFor("stand"));
  });

  /** One jump from rest on flat ground, with a plain integration. Returns the apex (px) and the time in the air (ms). */
  function jump(baby: boolean): { apex: number; airMs: number } {
    let state: PlayerState = { ...initialPlayer(), grounded: true };
    let y = 0;
    let apex = 0;
    let vy = 0;
    let airMs = 0;
    let air = false;
    for (let i = 0; i < 240; i++) {
      const input: PlayerInput = { ...emptyInput(), jump: i < 90 };
      const env: PlayerEnv = { grounded: y >= 0 && vy >= 0 && i > 0 && air ? true : !air, canStand: true, vx: 0, vy, ...(baby ? { baby: true } : {}) };
      state = stepPlayer(state, input, env, DT).state;
      vy = state.vy;
      if (!state.grounded || vy < 0) air = true;
      y += (vy * DT) / 1000;
      if (air && y >= 0) {
        y = 0;
        if (i > 3) break;
      }
      apex = Math.min(apex, y);
      if (air) airMs += DT;
    }
    return { apex: -apex, airMs };
  }

  it("his jump is floaty: about as high, but he hangs in the air much longer", () => {
    const n = jump(false);
    const b = jump(true);
    expect(b.apex).toBeGreaterThan(0);
    expect(b.apex).toBeLessThanOrEqual(n.apex + 1); // never higher: the level lint relies on it
    expect(b.airMs).toBeGreaterThan(n.airMs * 1.2);
    expect(BABY.gravity).toBeLessThan(TUNING.gravity);
    expect(BABY.maxFallSpeed).toBeLessThan(TUNING.maxFallSpeed);
  });

  it("he runs a bit slower, and a normal Arni still runs at TUNING.runSpeed", () => {
    const run = (baby: boolean) => {
      let s: PlayerState = { ...initialPlayer(), grounded: true };
      let vx = 0;
      for (let i = 0; i < 90; i++) {
        s = stepPlayer(s, { ...emptyInput(), right: true }, { grounded: true, canStand: true, vx, vy: 0, ...(baby ? { baby: true } : {}) }, DT).state;
        vx = s.vx;
      }
      return vx;
    };
    expect(run(false)).toBeCloseTo(TUNING.runSpeed, 5);
    expect(run(true)).toBeCloseTo(BABY.runSpeed, 5);
    expect(BABY.runSpeed).toBeLessThan(TUNING.runSpeed);
  });

  it("baby: false is exactly the same as no flag at all", () => {
    let a: PlayerState = { ...initialPlayer(), grounded: true };
    let b: PlayerState = { ...initialPlayer(), grounded: true };
    for (let i = 0; i < 200; i++) {
      const input: PlayerInput = { ...emptyInput(), right: i % 50 < 30, jump: i % 37 < 8, down: i % 70 > 60 };
      const ea: PlayerEnv = { grounded: i % 5 !== 0, canStand: true, vx: a.vx, vy: a.vy };
      const eb: PlayerEnv = { grounded: i % 5 !== 0, canStand: true, vx: b.vx, vy: b.vy, baby: false };
      a = stepPlayer(a, input, ea, DT).state;
      b = stepPlayer(b, input, eb, DT).state;
      expect(b).toEqual(a);
    }
  });

  it("he can still swim, with or without fins", () => {
    for (const fins of [false, true]) {
      let s: PlayerState = initialPlayer();
      let vx = 0;
      let vy = 0;
      for (let i = 0; i < 90; i++) {
        s = stepPlayer(s, { ...emptyInput(), right: true }, { grounded: false, canStand: true, vx, vy, baby: true, canSwim: fins, water: { submerged: 1 } }, DT).state;
        vx = s.vx;
        vy = s.vy;
      }
      expect(s.swimming, `fins ${fins}`).toBe(true);
      expect(vx, `fins ${fins}`).toBeGreaterThan(100);
    }
  });
});

describe("mouse holes", () => {
  const rows = [
    "##########",
    "##########",
    "##########",
    "#P.......#",
    "#...O....#", // a mouse hole standing in an otherwise open row
    "##########",
  ];

  it("is a tile on its own letter, solid for everyone but Baby Arni", () => {
    const letter = Object.keys(TILE_CHARS).find((k) => TILE_CHARS[k] === "mouseHole");
    expect(letter).toBeDefined();
    expect(letter! in SPAWN_CHARS).toBe(false);
    expect(letter! in AMBER_CHARS).toBe(false);
    expect(TILE_KINDS).toContain("mouseHole");
    expect(TILE_PROPS.mouseHole.solid).toBe(true); // a wall to everything else: enemies, shots, the level lint
    expect(TILE_PROPS.mouseHole.babyPass).toBe(true);
    for (const k of TILE_KINDS) if (k !== "mouseHole") expect(TILE_PROPS[k].babyPass, k).toBe(false);
  });

  it("normal Arni is blocked, Baby Arni isn't (the tile itself)", () => {
    const level = parseLevel(rows);
    expect(level.tiles[4][4]).toBe("mouseHole");
    expect(isSolidTile(level, 4, 4)).toBe(true);
    expect(isSolidTile(level, 4, 4, false)).toBe(true);
    expect(isSolidTile(level, 4, 4, true)).toBe(false);
    // Plain walls stop the baby too
    expect(isSolidTile(level, 0, 4, true)).toBe(true);
    expect(isSolidTile(level, 4, 5, true)).toBe(true);
  });

  it("normal Arni's body hits it; Baby Arni's body goes through", () => {
    const level = parseLevel(rows);
    const feet = 5 * TILE_SIZE;
    const cx = 4 * TILE_SIZE + TILE_SIZE / 2;
    for (const pose of ["stand", "crouch", "slide"] as const) {
      const n = bodyFor(pose);
      expect(rectHitsSolid(level, cx - n.width / 2, feet - n.height, cx + n.width / 2, feet - 1), `normal ${pose}`).toBe(true);
    }
    const b = bodyFor("stand", true);
    expect(rectHitsSolid(level, cx - b.width / 2, feet - b.height, cx + b.width / 2, feet - 1, true), "baby").toBe(false);
    // ...but only as a baby: the same small body without the form is still blocked
    expect(rectHitsSolid(level, cx - b.width / 2, feet - b.height, cx + b.width / 2, feet - 1, false)).toBe(true);
  });

  it("a one-tile-high gap fits Baby Arni and not normal Arni (a crawl-through)", () => {
    const level = parseLevel(["#####", "#P..#", "#####"]);
    // Row 1 is the gap: one tile (64px) high between ceiling (row 0) and floor (row 2).
    const feet = 2 * TILE_SIZE;
    const cx = 2 * TILE_SIZE + TILE_SIZE / 2;
    const n = bodyFor("stand");
    const b = bodyFor("stand", true);
    expect(rectHitsSolid(level, cx - n.width / 2, feet - n.height, cx + n.width / 2, feet - 1)).toBe(true);
    expect(rectHitsSolid(level, cx - b.width / 2, feet - b.height, cx + b.width / 2, feet - 1, true)).toBe(false);
  });

  it("has art that reads as a hole in a wall, and no live level uses one", () => {
    expect(BABY_ART.mouseHole).toBe("baby-t-mousehole");
    const svg = readFileSync(join(ASSET_DIR, "baby-arni/mousehole.svg"), "utf8");
    expect(svg).toMatch(/hole/i);
    for (const def of LEVELS.slice(0, 10)) {
      const level = parseLevel(def.rows);
      expect(level.tiles.some((row) => row.some((k) => k === "mouseHole")), def.id).toBe(false);
      expect(Object.values(level.amberContents), def.id).not.toContain("baby");
    }
  });
});

describe("pushing Baby Arni out where normal Arni fits", () => {
  it("stays put when normal Arni already fits there", () => {
    const level = parseLevel(["################", "#####P.....#####", "#####......#####", "#####......#####", "#####......#####", "################"]);
    const cx = 8 * TILE_SIZE;
    const bottom = 5 * TILE_SIZE;
    expect(pushOutOfTight(level, cx, bottom)).toEqual({ cx, bottom, pose: "stand" });
  });

  it("in a one-tile tunnel he crouches in place: normal Arni's crouch fits any tunnel he did", () => {
    const level = parseLevel(["##########", "#P..O....#", "##########"]);
    const cx = 2 * TILE_SIZE + TILE_SIZE / 2;
    const bottom = 2 * TILE_SIZE;
    expect(pushOutOfTight(level, cx, bottom)).toEqual({ cx, bottom, pose: "crouch" });
  });

  it("never teleports through a solid wall to a roomy spot on the far side", () => {
    const level = parseLevel(["..................", "################..", "#P...O.......#....", "##################"]);
    const cx = 11 * TILE_SIZE + TILE_SIZE / 2;
    const spot = pushOutOfTight(level, cx, 3 * TILE_SIZE);
    expect(spot === null || spot.cx < 13 * TILE_SIZE).toBe(true);
  });

  it("from inside a mouse hole itself he's set down beside it, as the pose that fits (not through another hole)", () => {
    const level = parseLevel([
      "##########",
      "##########",
      "#...##...#",
      "#...##...#",
      "#P..O....#",
      "##########",
    ]);
    const bottom = 5 * TILE_SIZE;
    const spot = pushOutOfTight(level, 4 * TILE_SIZE + TILE_SIZE / 2, bottom);
    expect(spot).not.toBeNull();
    const box = bodyFor(spot!.pose);
    expect(rectHitsSolid(level, spot!.cx - box.width / 2, bottom - box.height, spot!.cx + box.width / 2, bottom - 1)).toBe(false);
  });

  it("a hit inside a room reached only through a mouse hole glances off (he'd be stuck as normal Arni)", () => {
    // a two-tall room behind the hole (so normal Arni's body fits there) and nothing else
    const room = parseLevel([
      "#############",
      "#...#.......#",
      "#P..O.......#",
      "#############",
    ]);
    const bottom = 3 * TILE_SIZE;
    expect(pushOutOfTight(room, 8 * TILE_SIZE, bottom)).toBeNull();
    // ...but the start side is fine
    expect(pushOutOfTight(room, 2 * TILE_SIZE, bottom)).not.toBeNull();
  });

  it("hit in the entrance hole: the room side is skipped and the nearest valid spot on the other side is used", () => {
    const level = parseLevel([
      "##########",
      "##########",
      "#...##...#",
      "#...##...#",
      "#...O..P.#",
      "##########",
    ]);
    const spot = pushOutOfTight(level, 4 * TILE_SIZE + TILE_SIZE / 2, 5 * TILE_SIZE);
    expect(spot).not.toBeNull();
    expect(spot!.cx).toBeGreaterThan(5 * TILE_SIZE);
  });

  it("a hole that's only a shortcut (open on both sides) doesn't make a room a trap", () => {
    const room = parseLevel([
      "#############",
      "#...#.......#",
      "#P..O.......#",
      "#.....#######",
      "#############",
    ]);
    expect(pushOutOfTight(room, 8 * TILE_SIZE, 3 * TILE_SIZE)).not.toBeNull();
  });

  it("gives up (null) when nowhere nearby has room for him", () => {
    const level = parseLevel(["##############", "#P..O........#", "##############"]);
    expect(pushOutOfTight(level, 2 * TILE_SIZE, 2 * TILE_SIZE)).not.toBeNull(); // he can always crouch in a tunnel
    const hole = parseLevel(["#####", "#P#O#", "#####"]);
    expect(pushOutOfTight(hole, 3 * TILE_SIZE + TILE_SIZE / 2, 2 * TILE_SIZE)).toBeNull(); // inside a hole with walls either side, boxed in
  });
});

describe("mouse holes are not clingable", () => {
  it("a baby with claws doesn't cling to a hole; normal Arni can't climb it either way", () => {
    const level = parseLevel(["######", "#....#", "#.P.O#", "######"]);
    const x = 4 * TILE_SIZE - 14; // his right edge touches the hole's column
    const top = 2 * TILE_SIZE;
    expect(climbableWall(level, x - 14, top, x + 14, top + 48, 1)).toBe(true);
    expect(climbableWall(level, x - 14, top, x + 14, top + 48, 1, true)).toBe(false);
    // plain wall still clings for him
    const plain = parseLevel(["######", "#....#", "#.P.##", "######"]);
    expect(climbableWall(plain, x - 14, top, x + 14, top + 48, 1, true)).toBe(true);
  });
});

describe("no hit source waits in a hole-only room", () => {
  const bad = (rows: string[]) => hazardsInHoleRooms(parseLevel(rows)).map((u) => `${u.what} ${u.tx},${u.ty}`);

  it("flags an enemy or a spike drip behind a hole, and a thorn next to the room", () => {
    expect(bad(["#########", "#P..O.g.#", "#########"])).toEqual(["bunchling 6,1"]);
    expect(bad(["#########", "#P..O.!.#", "#########"])).toEqual(["icicle 6,1"]);
    expect(bad(["#########", "#P..O.^.#", "#########"])).toEqual(["thorns 6,1"]);
  });

  it("is fine on the start side, and an enemy outside any room is none of its business", () => {
    expect(bad(["###########", "#P.g.O.o..#", "###########"])).toEqual([]);
  });

  it("holds for every level, including the lagoon sandbox", () => {
    for (const def of LEVELS) expect(hazardsInHoleRooms(parseLevel(def.rows)), def.id).toEqual([]);
    expect(hazardsInHoleRooms(parseLevel(LAGOON_TEST_LEVEL))).toEqual([]);
  });
});

describe("reachability with Baby Arni", () => {
  //  A sealed little room with coins in it, a mouse hole in its left wall, and the baby amber on the near side.
  const rows = [
    "..................",
    "..................",
    "..r...............",
    "..........######..",
    "..........#.oo.#..",
    "P.........O..o.#..",
    "##################",
  ];
  const noAmber = rows.map((r) => r.replace("r", "."));
  const reach = jumpReach();

  it("a spot behind a mouse hole is unreachable without the baby, and reachable with it", () => {
    const level = parseLevel(rows);
    expect(reachableCells(level, reach).has("12,5")).toBe(false);
    expect(reachableCells(level, reach, new Set(["baby"])).has("12,5")).toBe(true);
    // ...and the cells on this side stay reachable either way
    expect(reachableCells(level, reach).has("5,5")).toBe(true);
    expect(reachableCells(level, reach, new Set(["baby"])).has("5,5")).toBe(true);
  });

  it("the baby amber earlier in the level makes the room reachable (it's an ability he can find)", () => {
    const level = parseLevel(rows);
    expect(abilitiesInReach(level, reach).has("baby")).toBe(true);
    expect(unreachableThings(level, reach)).toEqual([]);
  });

  it("without a baby amber the coins behind the hole are unreachable (and only those)", () => {
    const level = parseLevel(noAmber);
    const bad = unreachableThings(level, reach).map((u) => `${u.what} ${u.tx},${u.ty}`);
    expect(bad).toEqual(["coin 12,4", "coin 13,4", "coin 13,5"]);
  });

  it("walls don't leak: a coin two columns across a plain wall isn't 'grabbable' from outside", () => {
    const level = parseLevel(noAmber);
    // (12,4) is within two columns of nothing reachable here, but (11,4) is the room's first column
    const bad = unreachableThings(level, reach).map((u) => u.tx);
    expect(bad).toContain(12);
  });

  it("the baby's own reach is never better than normal Arni's (it's the conservative approximation)", () => {
    const n = jumpReach();
    const b = babyReach(n);
    for (const k of Object.keys(n) as (keyof typeof n)[]) expect(b[k], k).toBeLessThanOrEqual(n[k] ?? Infinity);
    // He's shorter, so he can't bonk as high (and grabs no higher)
    expect(b.bonkRise).toBeLessThan(n.bonkRise);
    expect(b.grabRise).toBeLessThanOrEqual(n.grabRise);
  });

  it("past the hole the baby's shorter body applies: an amber he can't bonk from the floor is flagged", () => {
    const room = (amberRow: number) =>
      parseLevel(
        [
          "..................",
          "..................",
          "..................",
          "..........#######.",
          "..........#.....#.",
          "..........#.....#.",
          "..r.......#.....#.",
          "..........#.....#.",
          "P.........O.....#.",
          "##################",
        ].map((row, ty) => (ty === amberRow ? row.slice(0, 13) + "A" + row.slice(14) : row)),
      );
    const n = jumpReach();
    const b = babyReach(n);
    expect(8 - 5).toBeLessThanOrEqual(b.bonkRise);
    expect(8 - 4).toBeLessThanOrEqual(n.bonkRise);
    expect(8 - 4).toBeGreaterThan(b.bonkRise);
    expect(unreachableThings(room(5), n)).toEqual([]);
    expect(unreachableThings(room(4), n).map((u) => `${u.what} ${u.tx},${u.ty}`)).toEqual(["amber 13,4"]);
  });

  it("jumping as a baby is no more than Arni's: the same apex from a spring or a stomp too", () => {
    const apex = (baby: boolean, from: (s: PlayerState) => PlayerState): number => {
      let state = from({ ...initialPlayer(), grounded: false });
      let vy = state.vy;
      let y = 0;
      let top = 0;
      for (let i = 0; i < 600; i++) {
        state = stepPlayer(state, emptyInput(), { grounded: false, canStand: true, vx: 0, vy, ...(baby ? { baby: true } : {}) }, DT).state;
        vy = state.vy;
        y += (vy * DT) / 1000;
        top = Math.min(top, y);
      }
      return -top;
    };
    for (const [name, launch] of [
      ["spring", (baby: boolean) => (s: PlayerState) => applySpring(s, false, baby)],
      ["high spring", (baby: boolean) => (s: PlayerState) => applySpring(s, true, baby)],
      ["stomp", (baby: boolean) => (s: PlayerState) => applyBounce(s, false, baby)],
      ["high stomp", (baby: boolean) => (s: PlayerState) => applyBounce(s, true, baby)],
    ] as const) {
      const n = apex(false, launch(false));
      const b = apex(true, launch(true));
      expect(b, name).toBeCloseTo(n, -1);
      expect(b, name).toBeLessThanOrEqual(n + 12);
    }
  });
});

describe("the baby pass can't leak through walls or past one-way drops", () => {
  const reach = jumpReach();
  const bad = (rows: string[], row?: number) => unreachableThings(parseLevel(rows), reach, row).map((u) => `${u.what} ${u.tx},${u.ty}`);

  it("a hole 6 tiles up a sheer wall is not reachable, so neither is the coin behind it", () => {
    expect(
      bad([
        ".......###",
        ".......O.#",
        ".......#.#",
        ".......#.#",
        ".......#.#",
        ".r.....#.#",
        ".......#o#",
        ".P.....#.#",
        "##########",
      ]),
    ).toContain("coin 8,6");
  });

  it("the baby amber at the bottom of a pit he can't climb out of doesn't clear the hole above", () => {
    expect(
      bad([
        "##########",
        "#P...O.o.#",
        "##..######",
        "#...######",
        "#...######",
        "#...######",
        "#...######",
        "#.r.######",
        "#...######",
        "#...######",
        "#...######",
        "##########",
      ]),
    ).toContain("coin 7,1");
  });

  it("the baby can still go through a hole that's within reach (the sandbox pattern)", () => {
    expect(
      bad([
        "..................",
        "..r...............",
        "..........######..",
        "..........#.oo.#..",
        "P.........O..o.#..",
        "##################",
      ]),
    ).toEqual([]);
  });

  it("an underwater hole in a ceiling can't be swum up through without fins: the game treats the hole as dry", () => {
    expect(
      bad(
        [
          "#####.....",
          "#.o.#.....",
          "#...#.....",
          "#...#.....",
          "#...#.....",
          "##O##.....",
          "#.........",
          "#.r.......",
          "#....P....",
          "##########",
        ],
        1,
      ),
    ).toContain("coin 2,1");
  });

  it("a baby glides less far than Arni (300 run vs 340), so the model glides him less", () => {
    expect(glideRatio(true)).toBeCloseTo(BABY.runSpeed / TUNING.glideFallSpeed, 6);
    expect(glideRatio(false)).toBeCloseTo(TUNING.runSpeed / TUNING.glideFallSpeed, 6);
    expect(glideRatio(true)).toBeLessThan(glideRatio(false));
  });
});

describe("the lagoon sandbox", () => {
  const level = parseLevel(LAGOON_TEST_LEVEL);
  const reach = jumpReach();
  const row = LAGOON_TEST_DEF.kind === "fixed" ? LAGOON_TEST_DEF.surface : undefined;

  it("has a baby amber, and a mouse hole into a small room with coins", () => {
    expect(Object.values(level.amberContents)).toContain("baby");
    const holes: { tx: number; ty: number }[] = [];
    level.tiles.forEach((r, ty) => r.forEach((k, tx) => k === "mouseHole" && holes.push({ tx, ty })));
    expect(holes.length).toBeGreaterThanOrEqual(1);
    const coins = level.spawns.filter((s) => s.kind === "coin");
    const behind = coins.filter((c) => c.tx > holes[0].tx && c.tx <= holes[0].tx + 6);
    expect(behind.length).toBeGreaterThanOrEqual(3);
  });

  it("nothing in it needs the power: the baby amber is reachable, and so is everything else with it", () => {
    expect(abilitiesInReach(level, reach, row).has("baby")).toBe(true);
    expect(unreachableThings(level, reach, row)).toEqual([]);
  });

  it("the nest (the exit) doesn't depend on it", () => {
    expect(reachableCells(level, reach, new Set(), row).has(`${level.spawns.filter((s) => s.kind === "nest")[0].tx},${level.spawns.filter((s) => s.kind === "nest")[0].ty}`)).toBe(true);
  });

  it("the room's coins really are behind the hole: unreachable until Arni has the baby", () => {
    const coins = level.spawns.filter((s) => s.kind === "coin");
    const without = reachableCells(level, reach, new Set(), row);
    const withBaby = reachableCells(level, reach, new Set(["baby"]), row);
    const hole = (() => {
      let at = { tx: 0, ty: 0 };
      level.tiles.forEach((r, ty) => r.forEach((k, tx) => k === "mouseHole" && (at = { tx, ty })));
      return at;
    })();
    const inside = coins.filter((c) => c.tx > hole.tx);
    expect(inside.length).toBeGreaterThan(0);
    // a standable spot in the room
    const spots = [...withBaby].filter((k) => !without.has(k));
    expect(spots.length).toBeGreaterThan(0);
  });
});

describe("art, hats, sounds and goat mode", () => {
  it("has a pickup/badge icon, and Arni's baby sprites, all real files", () => {
    const list = powerAssetList();
    expect(list.map((a) => a.key)).toContain("powerup-baby");
    const a = list.filter((x) => x.key === "powerup-baby")[0];
    expect(existsSync(join(ASSET_DIR, a.file))).toBe(true);
    const keys = babyArniAssetList().map((x) => x.key);
    expect(keys).toEqual(expect.arrayContaining([BABY_ART.idle, BABY_ART.crouch, BABY_ART.mouseHole]));
    for (const x of babyArniAssetList()) expect(existsSync(join(ASSET_DIR, x.file)), x.file).toBe(true);
    // Arni's frame: the same 96×96 canvas, with feet at the bottom edge
    for (const k of [BABY_ART.idle, BABY_ART.crouch]) {
      const x = babyArniAssetList().filter((y) => y.key === k)[0];
      expect([x.width, x.height]).toEqual([96, 96]);
    }
  });

  it("every baby sprite is well-formed SVG with a diaper and a pacifier", () => {
    for (const x of babyArniAssetList()) {
      const svg = readFileSync(join(ASSET_DIR, x.file), "utf8");
      expect(svg.trim().startsWith("<svg"), x.file).toBe(true);
      expect(svg.trim().endsWith("</svg>"), x.file).toBe(true);
      if (x.key === BABY_ART.mouseHole) continue;
      expect(svg, x.file).toMatch(/diaper/i);
      expect(svg, x.file).toMatch(/pacifier/i);
    }
  });

  it("hats sit lower and a bit smaller on Baby Arni, in every pose and for every hat", () => {
    for (const kind of ["head", "face"] as const) {
      for (const pose of ["stand", "crouch"] as const) {
        const n = hatAnchor(kind, pose, 1, 0);
        const b = hatAnchor(kind, pose, 1, 0, true);
        expect(b.y, `${kind} ${pose}`).toBeGreaterThan(n.y); // lower on screen (y grows downward)
        expect(b.y, `${kind} ${pose}`).toBeLessThan(0);
        expect(b.y, `${kind} ${pose}`).toBeGreaterThan(-96);
        expect(b.x, `${kind} ${pose}`).toBeGreaterThan(0);
        // On a baby facing left it mirrors
        expect(hatAnchor(kind, pose, -1, 0, true).x).toBe(-b.x);
      }
    }
    expect(hatScale(false)).toBe(1);
    expect(hatScale(true)).toBeLessThan(1);
    expect(hatScale(true)).toBeGreaterThan(0.4);
    expect(HATS.length).toBeGreaterThan(0);
  });

  it("the baby's head top matches his head anchor (the hat sits on it, in the standing art)", () => {
    // The sprite's header comment names the head top and the eyes in the 96×96 frame.
    const svg = readFileSync(join(ASSET_DIR, "baby-arni/idle.svg"), "utf8");
    const top = /head top at \((\d+),\s*(\d+)\)/i.exec(svg);
    expect(top).not.toBeNull();
    const a = hatAnchor("head", "stand", 1, 0, true);
    expect(a.x).toBeCloseTo(Number(top![1]) - 48, 5);
    expect(a.y).toBeCloseTo(Number(top![2]) - 96, 5);
    const crouch = readFileSync(join(ASSET_DIR, "baby-arni/crouch.svg"), "utf8");
    const ct = /head top at \((\d+),\s*(\d+)\)/i.exec(crouch);
    expect(ct).not.toBeNull();
    const ca = hatAnchor("head", "crouch", 1, 0, true);
    expect(ca.x).toBeCloseTo(Number(ct![1]) - 48, 5);
    expect(ca.y).toBeCloseTo(Number(ct![2]) - 96, 5);
  });

  it("his tail trail streams from a point just behind him", () => {
    const n = trailAnchor("stand", 1);
    const b = trailAnchor("stand", 1, true);
    expect(b.x).toBeLessThan(0);
    expect(b.x).toBeGreaterThan(n.x); // closer in: he's smaller
  });

  it("has sounds for the change and the pop back, each with a goat-mode bleat", () => {
    for (const id of ["transform", "popBack"] as const) {
      expect(SFX[id], id).toBeDefined();
      expect(BLEAT_VOICE[id], id).toBeDefined();
      const bleat = bleatFor(id);
      expect(renderSfx(SFX[id], 22050).length, id).toBeGreaterThan(0);
      expect(renderSfx(bleat, 22050).length, id).toBeGreaterThan(0);
    }
  });

  it("in goat mode he's a baby goat in a diaper, with the same frame and the same anchors", () => {
    expect(GOAT_SKINS[BABY_ART.idle]).toBe(GOAT_ART.arniBabyIdle);
    expect(GOAT_SKINS[BABY_ART.crouch]).toBe(GOAT_ART.arniBabyCrouch);
    const goats = goatAssetList();
    for (const g of [GOAT_ART.arniBabyIdle, GOAT_ART.arniBabyCrouch]) {
      const a = goats.filter((x) => x.key === g)[0];
      expect(a, g).toBeDefined();
      expect([a.width, a.height]).toEqual([96, 96]);
      const svg = readFileSync(join(ASSET_DIR, a.file), "utf8");
      expect(svg).toMatch(/diaper/i);
      expect(svg).toMatch(/pacifier/i);
      expect(svg).toMatch(/head top at/i);
    }
    const idle = readFileSync(join(ASSET_DIR, "goat/arni-baby-idle.svg"), "utf8");
    const dino = readFileSync(join(ASSET_DIR, "baby-arni/idle.svg"), "utf8");
    expect(/head top at \(([\d]+,\s*[\d]+)\)/i.exec(idle)![1]).toBe(/head top at \(([\d]+,\s*[\d]+)\)/i.exec(dino)![1]);
    for (const a of babyArniAssetList()) {
      const s = goatSkinned(a, true);
      expect(s.key).toBe(a.key);
      expect({ w: s.width, h: s.height }).toEqual({ w: a.width, h: a.height });
    }
    // the mouse hole is terrain: it stays as it is
    expect(GOAT_SKINS[BABY_ART.mouseHole]).toBeUndefined();
  });
});

describe("flag off: the live game has none of it", () => {
  it("the live power list, asset manifest and Arni's numbers are v1's", () => {
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    for (const k of [BABY_ART.idle, BABY_ART.crouch, BABY_ART.mouseHole, "powerup-baby"]) expect(Object.keys(ASSETS), k).not.toContain(k);
    expect(TIMED_POWERS).toContain("baby"); // the lists are code, the preview flag only gates where it's handed out
    expect(TUNING.jumpVelocity).toBe(860);
    expect(TUNING.gravity).toBe(2000);
    expect(TUNING.runSpeed).toBe(340);
    expect(TUNING.fallGravityMult).toBe(1.7);
    expect(TUNING.maxFallSpeed).toBe(1100);
  });

  it("no live level has a mouse hole or a baby amber, and the live goat skins don't list baby art unless it's loaded", () => {
    for (const def of LEVELS.slice(0, 10)) {
      const level = parseLevel(def.rows);
      expect(level.tiles.some((r) => r.some((k) => k === "mouseHole")), def.id).toBe(false);
    }
    expect(Object.keys(ASSETS).filter((k) => /baby-arni|arni-baby/.test(k))).toEqual([]);
  });
});

describe("the mouse hole hint", () => {
  const beside = { left: 0, right: 40, top: 100, bottom: 178 };
  const hole = { left: 40, right: 104, top: 128, bottom: 192 };

  it("says what the hole needs", () => {
    expect(HOLE_HINT).toMatch(/baby/i);
  });
  it("shows when full-size Arni bumps the hole from the side, then waits before saying it again", () => {
    expect(holeHintDue({ baby: false, arni: beside, hole, nowMs: 5000, lastMs: -Infinity })).toBe(true);
    expect(holeHintDue({ baby: false, arni: beside, hole, nowMs: 5500, lastMs: 5000 })).toBe(false);
    expect(holeHintDue({ baby: false, arni: beside, hole, nowMs: 8000, lastMs: 5000 })).toBe(true);
  });
  it("stays quiet for Baby Arni, and when Arni only brushes past above or below", () => {
    expect(holeHintDue({ baby: true, arni: beside, hole, nowMs: 5000, lastMs: -Infinity })).toBe(false);
    const above = { left: 0, right: 40, top: 20, bottom: 98 };
    expect(holeHintDue({ baby: false, arni: above, hole, nowMs: 5000, lastMs: -Infinity })).toBe(false);
  });
});
