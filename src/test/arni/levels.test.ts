import { describe, it, expect } from "vitest";
import { LEVELS, levelRows, LEVEL_IDS, LIVE_LEVEL_COUNT, WORLDS, eggsExpected, levelById, levelsInPlay, nextLevelId } from "../../lib/arni/level/levels/index.js";
import { V1_LEVEL_IDS } from "../../lib/arni/saveV1.js";
import { icicleHangs } from "../../lib/arni/icicles.js";
import { WIND, windZones } from "../../lib/arni/wind.js";
import { chaseProblems } from "../../lib/arni/chase.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { findArena } from "../../lib/arni/arena.js";
import { findNest, levelGoal } from "../../lib/arni/goal.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { enoughKeys } from "../../lib/arni/mechanisms.js";
import { waterProblems, waterSurfaceRows } from "../../lib/arni/water.js";

/** v1's ten levels: all the live game knows (Arni 2's worlds come after them). */
const V1 = LEVELS.slice(0, LIVE_LEVEL_COUNT);

describe("the 10 levels", () => {
  it("there are exactly 10, numbered 1..10 with difficulty 1..10", () => {
    expect(V1).toHaveLength(10);
    expect(V1.map((l) => l.id)).toEqual(V1_LEVEL_IDS);
    V1.forEach((l, i) => {
      expect(l.number).toBe(i + 1);
      expect(l.difficulty).toBe(i + 1);
    });
  });

  it("every level has a unique id like w1-3, matching its world and place", () => {
    expect(new Set(LEVEL_IDS).size).toBe(LEVELS.length);
    for (const l of LEVELS) {
      const inWorld = LEVELS.filter((o) => o.world === l.world);
      expect(l.id).toBe(`w${l.world}-${inWorld.indexOf(l) + 1}`);
    }
    expect(LEVEL_IDS.slice(0, 2)).toEqual(["w1-1", "w1-2"]);
  });

  it("levels 1–5 are World 1 (Volcanic Jungle), 6–10 World 2 (Banana Factory)", () => {
    expect(WORLDS.slice(0, 2).map((w) => w.id)).toEqual(["1", "2"]);
    expect(V1.slice(0, 5).every((l) => l.world === "1")).toBe(true);
    expect(V1.slice(5).every((l) => l.world === "2")).toBe(true);
    for (const l of V1) expect(WORLDS.find((w) => w.id === l.world)!.theme).toBe(l.theme);
  });

  it("finds levels by id and knows what comes next", () => {
    expect(levelById("w1-3")?.name).toBe("Thorny Trail");
    expect(levelById("nope")).toBeUndefined();
    expect(nextLevelId("w1-5")).toBe("w2-1");
    // In the preview save, beating Rex's Throne opens World 3's first level (its door decides when you can go).
    expect(nextLevelId("w2-5")).toBe("w3-1");
    expect(nextLevelId(LEVEL_IDS[LEVEL_IDS.length - 1])).toBeNull();
  });

  it("levels 1–5 are in the volcano, 6–10 in Rex's banana factory", () => {
    expect(V1.slice(0, 5).every((l) => l.theme === "volcano")).toBe(true);
    expect(V1.slice(5).every((l) => l.theme === "factory")).toBe(true);
  });

  for (const def of LEVELS) {
    describe(`Level ${def.number}: ${def.name}`, () => {
      const level = parseLevel(def.rows);

      it("parses (long, or tall for a climb)", () => {
        expect(level.width > 60 || isTallLevel(level.height)).toBe(true);
      });

      it(`has exactly ${eggsExpected(def)} hidden eggs (3; none on a secret world's boss level)`, () => {
        expect(level.spawns.filter((s) => s.kind === "egg")).toHaveLength(eggsExpected(def));
      });

      it(`ends ${def.goal === "boss" ? "with a boss arena" : "at the goal nest"}`, () => {
        expect(levelGoal(level)).toBe(def.goal);
        if (def.goal === "boss") {
          const arena = findArena(level);
          expect(arena).not.toBeNull();
          expect(arena!.rightTx - arena!.leftTx).toBeGreaterThanOrEqual(14);
          expect(def.boss).toBeDefined();
        } else {
          // At the far end: the right of a long level, the top of a climb, the bottom of a fall (Coral Drop).
          const nest = findNest(level)!;
          if (isTallLevel(level.height)) expect(nest.ty < 8 || nest.ty > level.height - 8).toBe(true);
          else expect(nest.tx).toBeGreaterThan(level.width - 10);
          expect(def.boss).toBeUndefined();
        }
      });

      // A level with water is checked at its water levels below: its pools are too deep to climb out of on foot.
      if (!def.water) {
        it("everything can be reached", () => {
          expect(unreachableThings(level, jumpReach())).toEqual([]);
        });
      }

      it("has a key for every locked door", () => {
        expect(enoughKeys(level)).toBe(true);
      });

      it("has at least one checkpoint", () => {
        expect(level.spawns.some((s) => s.kind === "checkpoint")).toBe(true);
      });

      it("every icicle hangs from something; no updraft is taller than one gust can carry Arni", () => {
        for (const s of level.spawns) if (s.kind === "icicle") expect(icicleHangs(level, s.tx, s.ty), `${s.tx},${s.ty}`).toBe(true);
        for (const z of windZones(level)) if (z.dir === "up") expect((z.bottom - z.top) / TILE_SIZE).toBeLessThanOrEqual(WIND.maxUpdraftTiles);
      });

      if (def.chase) {
        const chase = def.chase;
        it("is a fair chase", () => {
          expect(chaseProblems(level, chase)).toEqual([]);
        });
      }

      if (def.water) {
        const water = def.water;
        it("has valid water (surfaces inside the map; a tide's high water above its low)", () => {
          expect(waterProblems(level, water)).toEqual([]);
        });

        it("everything can be reached while swimming, at every water level (a tide: low and high)", () => {
          for (const row of waterSurfaceRows(water)) expect(unreachableThings(level, jumpReach(), Math.ceil(row)), `surface row ${row}`).toEqual([]);
        });
      }
    });
  }

  it("difficulty ramps: later levels have more minions and are longer", () => {
    const stats = V1.map((d) => {
      const l = parseLevel(d.rows);
      return { width: l.width, minions: l.spawns.filter((s) => isEnemyKind(s.kind)).length };
    });
    const firstHalf = stats.slice(0, 5);
    const secondHalf = stats.slice(5);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(secondHalf.map((s) => s.minions))).toBeGreaterThan(avg(firstHalf.map((s) => s.minions)));
    expect(stats[9].minions).toBeGreaterThan(stats[0].minions * 2);
    expect(stats[9].width).toBeGreaterThan(stats[0].width);
  });

  it("flying crowns only appear in later levels, and get more common", () => {
    const crowns = V1.map((d) => parseLevel(d.rows).spawns.filter((s) => s.kind === "crownie").length);
    expect(crowns.slice(0, 6).every((n) => n === 0)).toBe(true);
    expect(crowns.slice(6).every((n) => n > 0)).toBe(true);
    for (let i = 7; i < 10; i++) expect(crowns[i]).toBeGreaterThanOrEqual(crowns[i - 1]);
  });

  it("each world has 1–5 levels (a world's level list is one row of 5)", () => {
    for (const w of WORLDS) {
      const n = LEVELS.filter((l) => l.world === w.id).length;
      expect(n, w.name).toBeGreaterThan(0);
      expect(n, w.name).toBeLessThanOrEqual(5);
    }
  });

  it("each level has a distinct name", () => {
    expect(new Set(LEVELS.map((l) => l.name)).size).toBe(LEVELS.length);
  });
});

describe("World 3: Frozen Peaks (preview only)", () => {
  const peaks = LEVELS.filter((l) => l.world === "3");

  it("comes after the 10 v1 levels, and the live game never sees it", () => {
    expect(LEVELS.indexOf(peaks[0])).toBe(LIVE_LEVEL_COUNT);
    expect(levelsInPlay(false)).toEqual(V1);
    expect(levelsInPlay(true, true, true)).toEqual(LEVELS);
  });

  it("its levels are w3-1, w3-2, … in the Peaks theme, ending at goal nests until the boss", () => {
    peaks.forEach((l, i) => {
      expect(l.id).toBe(`w3-${i + 1}`);
      expect(l.theme).toBe("peaks");
      if (i < 4) expect(l.goal).toBe("nest");
    });
  });

  it("Snowy Foothills teaches the world: ice, thin ice, icicles, wind and a Frostling", () => {
    const l = parseLevel(levelById("w3-1")!.rows);
    const tiles = new Set(l.tiles.reduce<string[]>((a, r) => a.concat(r.filter((k): k is NonNullable<typeof k> => !!k)), []));
    for (const k of ["ice", "thinIce"]) expect(tiles.has(k), k).toBe(true);
    expect(windZones(l).length).toBeGreaterThan(0);
    const kinds = l.spawns.map((s) => s.kind);
    expect(kinds).toContain("icicle");
    expect(kinds).toContain("frostling");
  });

  it("there are four levels before the boss, each with its own name", () => {
    expect(peaks.map((l) => l.name).slice(0, 4)).toEqual(["Snowy Foothills", "The Big Climb", "Icicle Caverns", "Avalanche Pass"]);
  });

  it("Icicle Caverns is a cave of icicles with locked doors to find keys for", () => {
    const def = levelById("w3-3")!;
    const l = parseLevel(def.rows);
    expect(def.backdrop).toBe("cave");
    expect(l.spawns.filter((s) => s.kind === "icicle").length).toBeGreaterThanOrEqual(8);
    expect(l.spawns.filter((s) => s.kind === "key").length).toBeGreaterThanOrEqual(2);
    expect(l.tiles.some((r) => r.indexOf("lockedDoor") >= 0)).toBe(true);
    // A cave: a rock roof over the whole level.
    expect(l.tiles[0].every((k) => k === "ground")).toBe(true);
  });

  it("Avalanche Pass is a chase, slower than Arni, that stops before the nest", () => {
    const def = levelById("w3-4")!;
    expect(def.chase).toBeDefined();
    expect(chaseProblems(parseLevel(def.rows), def.chase!)).toEqual([]);
    expect(parseLevel(def.rows).width).toBeGreaterThan(150);
  });

  it("The Big Climb is a vertical level, with claws to help", () => {
    const l = parseLevel(levelById("w3-2")!.rows);
    expect(isTallLevel(l.height)).toBe(true);
    expect(l.height).toBeGreaterThan(l.width);
    expect(Object.keys(l.amberContents).map((k) => l.amberContents[k])).toContain("claws");
  });
});

describe("a classic fire never shares a level with a level-long SPECIAL (Milestone 7.5 B3)", () => {
  const letterOf = (kind: string) => Object.keys(AMBER_CHARS).filter((c) => AMBER_CHARS[c] === kind)[0];
  const FIRE = letterOf("fire");
  const LONG = ["jetpack", "dig", "iceBreath"].map(letterOf);

  it("finds the amber letters", () => {
    expect(FIRE).toBe("f");
    expect(LONG).toEqual(["t", "d", "i"]);
  });

  it("no level (preview rows) places a fire amber beside a jet pack, dig claws or ice breath amber", () => {
    const bad = LEVELS.filter((l) => {
      const chars = levelRows(l, true).join("");
      return chars.indexOf(FIRE) >= 0 && LONG.some((c) => chars.indexOf(c) >= 0);
    }).map((l) => l.id);
    expect(bad).toEqual([]);
  });

  it("the live rows pass too", () => {
    for (const l of LEVELS) {
      const chars = l.rows.join("");
      expect(chars.indexOf(FIRE) >= 0 && LONG.some((c) => chars.indexOf(c) >= 0)).toBe(false);
    }
  });
});
