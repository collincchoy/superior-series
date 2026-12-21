import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT, WORLDS, levelById, levelRows, levelsInPlay, nextLevelId } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findNest } from "../../lib/arni/goal.js";
import { ROOF_SLAB_ROWS } from "../../lib/arni/airshipRoof.js";
import { findArena, findArenas } from "../../lib/arni/arena.js";
import { caughtByChase, chaseProblems, restartChase } from "../../lib/arni/chase.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { copterClearance, hasMegaAmber, walkersNearStart, withoutBreakables } from "../../lib/arni/level/skyLint.js";
import { keyRouteProblems } from "../../lib/arni/level/towerLint.js";
import { updraftApexFeet, updraftProblems, updraftSigns } from "../../lib/arni/level/updraftLint.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { islandClearance } from "../../lib/arni/sky.js";
import { doorState } from "../../lib/arni/hub.js";
import { endingOwed, endingPlays, completeEnding } from "../../lib/arni/ending.js";
import { emptySave, loadSave, recordWin } from "../../lib/arni/save.js";
import { heardSongs } from "../../lib/arni/decorations.js";
import { songForLevel } from "../../lib/arni/audio/music.js";
import { PINNED_RARE, pinnedBaby } from "../../lib/arni/pinned.js";
import { enoughKeys } from "../../lib/arni/mechanisms.js";

const sky = LEVELS.filter((l) => l.world === "5");
const parsed = (id: string): Level => parseLevel(levelById(id)!.rows);
const kinds = (id: string) => parsed(id).spawns.map((s) => s.kind);
const tileKinds = (id: string) => {
  const set = new Set<string>();
  for (const row of parsed(id).tiles) for (const k of row) if (k) set.add(k);
  return set;
};
const powers = (id: string) => Object.values(parsed(id).amberContents);

describe("World 5: Sky (preview only)", () => {
  it("is a numbered world with the sky theme, after the Lagoon", () => {
    const w = WORLDS.find((x) => x.id === "5");
    expect(w?.name).toBe("Sky");
    expect(w?.theme).toBe("sky");
    expect(WORLDS.findIndex((x) => x.id === "5")).toBe(WORLDS.findIndex((x) => x.id === "4") + 1);
  });

  it("has five levels, w5-1 to w5-5, in this order, after the Lagoon in play order", () => {
    expect(sky.map((l) => l.id)).toEqual(["w5-1", "w5-2", "w5-3", "w5-4", "w5-5"]);
    expect(sky.map((l) => l.name)).toEqual(["Cloud Steps", "Skyfall", "Storm Tower", "The Airship Chase", "Rex's Airship"]);
    expect(LEVELS.indexOf(sky[0])).toBe(LEVELS.findIndex((l) => l.id === "w4-5") + 1);
    expect(nextLevelId("w4-5")).toBe("w5-1");
    expect(nextLevelId("w5-4")).toBe("w5-5");
    // Goat Keep stays a secret world after it, and play never walks into it.
    expect(nextLevelId("w5-5")).toBeNull();
    expect(sky.map((l) => l.number)).toEqual([21, 22, 23, 24, 25]);
  });

  it("the first four end at a goal nest in the sky; the fifth is Sky Rex on the airship", () => {
    for (const l of sky.slice(0, 4)) {
      expect(l.goal, l.id).toBe("nest");
      expect(l.theme, l.id).toBe("sky");
    }
    const boss = sky[4];
    expect(boss.goal).toBe("boss");
    expect(boss.boss).toBe("skyRex");
    expect(boss.theme).toBe("airship");
    expect(boss.bossOnThrone).toBe(false);
    expect(boss.difficulty).toBeGreaterThanOrEqual(7);
    expect(findArena(parseLevel(boss.rows))).not.toBeNull();
    // Sky Rex is the only Sky Rex.
    expect(LEVELS.filter((l) => l.boss === "skyRex").map((l) => l.id)).toEqual(["w5-5"]);
  });

  it("the live game never sees it", () => {
    expect(levelsInPlay(false)).toHaveLength(LIVE_LEVEL_COUNT);
    for (const l of sky) expect(levelsInPlay(true, true, true)).toContain(l);
    expect(levelsInPlay(true, false).filter((l) => l.world === "5")).toHaveLength(5);
  });

  it("an old preview save that beat Captain Plantain before World 5 existed gets Cloud Steps unlocked on load", () => {
    const rec = { eggs: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } };
    const ids = LEVELS.map((l) => l.id);
    const old = { version: 2, unlocked: ids.slice(0, ids.indexOf("w4-5") + 1), levels: Object.fromEntries(ids.slice(0, ids.indexOf("w4-5") + 1).filter((id) => !id.startsWith("w3b")).map((id) => [id, rec])) };
    const loaded = loadSave({ getItem: () => JSON.stringify(old), setItem: () => undefined }, ids);
    expect(doorState(loaded, "5")).toBe("open");
    expect(loaded.unlocked).toContain("w5-1");
    expect(loaded.unlocked).not.toContain("w5-2");
    // …and a fresh or v1-only save gains nothing.
    expect(loadSave({ getItem: () => null, setItem: () => undefined }, ids).unlocked).toEqual(["w1-1"]);
  });

  it("with the real level list, beating Rex's Airship in the preview plays the ending, and leaves it owed until it has played", () => {
    const boss = levelById("w5-5")!;
    expect(endingPlays(boss, emptySave("w1-1"), true)).toEqual({ first: true });
    expect(endingPlays(boss, emptySave("w1-1"), false)).toBeNull();
    for (const l of sky.slice(0, 4)) expect(endingPlays(l, emptySave("w1-1"), true), l.id).toBeNull();
    const fresh = emptySave("w1-1");
    expect(endingOwed(fresh, true)).toBe(false);
    const won = recordWin(fresh, "w5-5", { eggs: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);
    expect(endingOwed(won, true)).toBe(true);
    expect(endingOwed(won, false)).toBe(false);
    expect(endingOwed(completeEnding(won), true)).toBe(false);
  });

  it("the Sky door opens when Captain Plantain's ship is beaten", () => {
    const fresh = emptySave("w1-1");
    expect(doorState(fresh, "5")).toBe("locked");
    const win = recordWin(fresh, "w4-5", { eggs: [true, false, false], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);
    expect(doorState(win, "5")).toBe("open");
  });

  it("Cloud Steps teaches the sky: clouds, balloons, an island, both minions, wings and Mega Arni", () => {
    const t = tileKinds("w5-1");
    expect(t.has("cloud")).toBe(true);
    expect(t.has("balloon")).toBe(true);
    expect(kinds("w5-1")).toContain("island");
    expect(kinds("w5-1")).toContain("bananacopter");
    expect(kinds("w5-1")).toContain("balloonBunch");
    expect(powers("w5-1")).toContain("wings");
    expect(powers("w5-1")).toContain("mega");
  });

  it("Skyfall is a vertical fall: start at the top, nest at the bottom, a tall backdrop, wings to help", () => {
    const def = levelById("w5-2")!;
    const l = parsed("w5-2");
    expect(isTallLevel(l.height)).toBe(true);
    expect(l.height).toBeGreaterThan(l.width);
    expect(def.backdrop).toBe("skyTall");
    expect(l.playerStart.ty).toBeLessThan(8);
    expect(findNest(l)!.ty).toBeGreaterThan(l.height - 8);
    expect(powers("w5-2")).toContain("wings");
    expect(kinds("w5-2")).toContain("bananacopter");
    expect(kinds("w5-2")).toContain("balloonBunch");
    expect(tileKinds("w5-2").has("cloud")).toBe(true);
  });

  it("Storm Tower is a vertical key level: at least three keys and locked doors, a jet pack to help, a tall backdrop", () => {
    const def = levelById("w5-3")!;
    const l = parsed("w5-3");
    expect(isTallLevel(l.height)).toBe(true);
    expect(def.backdrop).toBe("skyTall");
    expect(l.playerStart.ty).toBeGreaterThan(l.height - 8);
    expect(findNest(l)!.ty).toBeLessThan(8);
    expect(l.spawns.filter((s) => s.kind === "key").length).toBeGreaterThanOrEqual(3);
    expect(tileKinds("w5-3").has("lockedDoor")).toBe(true);
    expect(enoughKeys(l)).toBe(true);
    expect(powers("w5-3")).toContain("jetpack");
    expect(tileKinds("w5-3").has("windUp")).toBe(true);
  });

  it("The Airship Chase is a fair autoscroll chase that stops before the nest", () => {
    const def = levelById("w5-4")!;
    // the map in play is the rigging version (chaseRigging.test.ts covers its climb); its deck starts at the chase's stop column
    const l = parseLevel(levelRows(def, true));
    expect(def.chase).toBeDefined();
    expect(chaseProblems(l, def.chase!)).toEqual([]);
    expect(l.width).toBeGreaterThan(150);
    // The airship deck is safe ground: its checkpoint is past the line where the storm stops, and the storm stops at the deck's start.
    expect(def.chase!.stopCol).toBeLessThanOrEqual(Math.min(...l.spawns.filter((x) => x.kind === "checkpoint" && x.tx >= def.chase!.stopCol).map((x) => x.tx)));
    expect(def.secretExit).toBeUndefined();
    expect(kinds("w5-4")).not.toContain("secretExit");
    expect(l.spawns.some((x) => x.kind === "checkpoint" && x.tx >= def.chase!.stopCol)).toBe(true);
    // respawning at any checkpoint must not put the restarted storm on Arni (the front never starts past its stop column)
    for (const c of l.spawns.filter((x) => x.kind === "checkpoint")) {
      const cx = (c.tx + 0.5) * TILE_SIZE;
      const again = restartChase(def.chase!, cx, (c.ty + 1) * TILE_SIZE);
      expect(again.front, `checkpoint ${c.tx}`).toBeLessThanOrEqual(def.chase!.stopCol * TILE_SIZE);
      expect(caughtByChase(again, { left: cx - 22, right: cx + 22, top: c.ty * TILE_SIZE, bottom: (c.ty + 1) * TILE_SIZE }), `checkpoint ${c.tx}`).toBe(false);
    }
  });

  it("Rex's Airship has a run-up of 3 eggs before the gate, then the arena", () => {
    const l = parsed("w5-5");
    const arena = findArena(l)!;
    for (const s of l.spawns.filter((x) => x.kind === "egg")) expect(s.tx, "egg before the gate").toBeLessThan(arena.gateTx);
    expect(arena.rightTx - arena.leftTx).toBeGreaterThanOrEqual(20);
    expect(l.spawns.some((s) => s.kind === "checkpoint" && s.tx < arena.gateTx)).toBe(true);
  });

  it("each level is a fair size: no bigger than the largest existing levels, in tiles and in things placed", () => {
    const others = LEVELS.filter((l) => l.world !== "5").map((l) => parseLevel(l.rows));
    const maxArea = Math.max(...others.map((p) => p.width * p.height));
    const maxWidth = Math.max(...others.map((p) => p.width));
    const maxHeight = Math.max(...others.map((p) => p.height));
    const maxSpawns = Math.max(...others.map((p) => p.spawns.length));
    const maxMinions = Math.max(...others.map((p) => p.spawns.filter((s) => isEnemyKind(s.kind)).length));
    // A later arena of a staged fight (the finale's balloon roof) is a stage Arni is carried to, not ground he covers: its columns above its slab don't count.
    const walked = (p: ReturnType<typeof parseLevel>) => p.width * p.height - findArenas(p).slice(1).reduce((n, a) => n + (a.rightTx - a.gateTx + 1) * (a.floorTy + 1 + ROOF_SLAB_ROWS), 0);
    for (const l of sky) {
      const p = parseLevel(l.rows);
      expect(walked(p), `${l.id} area`).toBeLessThanOrEqual(maxArea);
      expect(p.width, `${l.id} width`).toBeLessThanOrEqual(maxWidth);
      expect(p.height, `${l.id} height`).toBeLessThanOrEqual(maxHeight);
      expect(p.spawns.length, `${l.id} spawns`).toBeLessThanOrEqual(maxSpawns);
      expect(p.spawns.filter((s) => isEnemyKind(s.kind)).length, `${l.id} minions`).toBeLessThanOrEqual(maxMinions);
    }
  });

  it("no checkpoint floats: something stands right under each one", () => {
    for (const l of sky) {
      const p = parseLevel(l.rows);
      for (const c of p.spawns.filter((x) => x.kind === "checkpoint")) {
        const under = p.tiles[c.ty + 1][c.tx];
        expect(under !== null && TILE_PROPS[under].standable, `${l.id} checkpoint ${c.tx},${c.ty}`).toBe(true);
      }
    }
  });

  it("every minion in a sky level can be beaten: each flyer has a spot to be reached from", () => {
    // Flyers hover where nothing stands under them, so they are checked by hand-written rules below; here only
    // that every placed minion sits on a cell the lint knows (unreachableThings covers the rest).
    for (const l of sky) expect(unreachableThings(parseLevel(l.rows), jumpReach()), l.id).toEqual([]);
  });
});

describe("Sky level lints (every level in play)", () => {
  for (const def of levelsInPlay(true, true, true)) {
    const level = parseLevel(def.rows);

    it(`${def.id}: every Bananacopter has a clear tile above and below its wave`, () => {
      expect(copterClearance(level)).toEqual([]);
    });

    it(`${def.id}: every bobbing island has room to bob`, () => {
      expect(islandClearance(level)).toEqual([]);
    });

    if (hasMegaAmber(level)) {
      it(`${def.id}: with a Mega amber, still fully reachable with its crates, boulders and crumble removed`, () => {
        expect(unreachableThings(withoutBreakables(level), jumpReach())).toEqual([]);
      });
    }
  }

  it("the Mega lint really removes breakable blocks", () => {
    const l = parseLevel(["..........", "....XR%...", "..P.x...N.", "##########"]);
    const clean = withoutBreakables(l);
    for (const k of clean.tiles[1]) expect(k).toBeNull();
    expect(hasMegaAmber(l)).toBe(true);
    expect(hasMegaAmber(parseLevel(["P.N", "###"]))).toBe(false);
  });

  it("the copter lint flags a floor or cloud in a copter's wave and passes an open sky", () => {
    // The copter at row 2 waves over rows 1-3; rows 0 and 4 are its clear tiles.
    const bad = parseLevel(["..........", "..........", "....e.....", "..........", "##########", "..P......."]);
    expect(copterClearance(bad).length).toBeGreaterThan(0);
    const good = parseLevel(["..........", "..........", "....e.....", "..........", "..........", "..P.......", "##########"]);
    expect(copterClearance(good)).toEqual([]);
    const cloud = parseLevel(["..........", "..........", "....e.....", "..........", "...++.....", "..P.......", "##########"]);
    expect(copterClearance(cloud).length).toBeGreaterThan(0);
    const inside = parseLevel(["..........", "..........", "....e.....", "...++.....", "..........", "..P.......", "##########"]);
    expect(copterClearance(inside).length).toBeGreaterThan(0);
  });

  it("a wall in the wave just turns the copter round: only what is in front of the wall counts", () => {
    const wall = parseLevel(["#.........", "#.........", "#...e.....", "#.........", "#.........", "#.P.......", "##########"]);
    expect(copterClearance(wall)).toEqual([]);
    // …but a floor in front of the wall still does.
    const floorBeforeWall = parseLevel(["#.........", "#.........", "#...e.....", "#.........", "#.##......", "#.P.......", "##########"]);
    expect(copterClearance(floorBeforeWall).length).toBeGreaterThan(0);
  });
});

describe("Storm Tower's keys and updrafts (a route lint that respects walls, ceilings and doors)", () => {
  const rows = levelById("w5-3")!.rows;
  const withChange = (edits: [number, number, string][]) => {
    const copy = rows.map((r) => r.split(""));
    for (const [tx, ty, ch] of edits) copy[ty][tx] = ch;
    return parseLevel(copy.map((r) => r.join("")));
  };

  it("the doors open in turn: every key is reachable before the door it opens, and the nest is reached", () => {
    expect(keyRouteProblems(parsed("w5-3"))).toEqual([]);
  });

  it("flags a key behind its own door (floor 1's key moved past door 1, floor 3's past door 3)", () => {
    expect(keyRouteProblems(withChange([[6, 39, "."], [21, 44, "q"]])).length).toBeGreaterThan(0);
    expect(keyRouteProblems(withChange([[9, 20, "."], [20, 24, "q"]])).length).toBeGreaterThan(0);
  });

  it("a jump never goes up through a floor (it would pass the old model)", () => {
    const l = parseLevel(["...", "..N", "###", "P..", "###"]);
    expect(keyRouteProblems(l).length).toBeGreaterThan(0);
    const open = parseLevel(["...", "..N", "..#", "P..", "###"]);
    expect(keyRouteProblems(open)).toEqual([]);
  });

  it("every updraft in every level lifts Arni onto the ledge beside its top, over the start of every gust", () => {
    for (const def of levelsInPlay(true, true, true)) expect(updraftProblems(parseLevel(def.rows)), def.id).toEqual([]);
  });

  it("the physics: a short column falls short of its ledge, and one up through the hole's row gets him above it", () => {
    const column = (topRow: number) => {
      const r = ["........", "........", "........", "...#....", "........", "........", "........", "........", "........", "########"];
      r[8] = "....P...";
      for (let ty = topRow; ty <= 8; ty++) r[ty] = r[ty].slice(0, 2) + "'" + r[ty].slice(3);
      return parseLevel(r);
    };
    expect(updraftProblems(column(3))).toEqual([]);
    expect(updraftProblems(column(4)).length).toBeGreaterThan(0);
    const high = updraftApexFeet(column(3), 2, 9 * TILE_SIZE, 0, false);
    expect(high).toBeLessThan(3 * TILE_SIZE);
    expect(updraftApexFeet(column(8), 2, 9 * TILE_SIZE, 0, false)).toBeGreaterThan(7 * TILE_SIZE);
  });
});

describe("Sky's music, pins and the airship tune", () => {
  it("the airship (Sky Rex's run-up) plays the Sky tune, like the sky", () => {
    expect(songForLevel("airship")).toBe("sky");
    expect(songForLevel("sky")).toBe("sky");
  });

  it("the other worlds' tunes are as they were (live equivalence), and Goat Keep keeps its ids and its place after the Sky", () => {
    expect(["volcano", "factory", "peaks", "keep", "lagoon", "ship"].map((t) => songForLevel(t as Parameters<typeof songForLevel>[0]))).toEqual(["volcano", "factory", "peaks", "goatKeep", "lagoon", "lagoon"]);
    expect(LEVELS.slice(0, LIVE_LEVEL_COUNT).map((l) => l.id)).toEqual(["w1-1", "w1-2", "w1-3", "w1-4", "w1-5", "w2-1", "w2-2", "w2-3", "w2-4", "w2-5"]);
    const keep = LEVELS.filter((l) => l.world === "3b");
    expect(keep.map((l) => l.id)).toEqual(["w3b-1", "w3b-2", "w3b-3", "w3b-4"]);
    expect(keep.map((l) => l.number)).toEqual([26, 27, 28, 29]);
    expect(LEVELS.indexOf(keep[0])).toBe(LEVELS.indexOf(sky[4]) + 1);
  });

  it("beating a Sky level puts the Sky tune on the jukebox", () => {
    const fresh = emptySave("w1-1");
    expect(heardSongs(fresh)).not.toContain("sky");
    for (const l of sky) {
      const s = recordWin(fresh, l.id, { eggs: [false, false, false], coins: 0, trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);
      expect(heardSongs(s), l.id).toContain("sky");
    }
  });

  it("every Sky level pins a baby: the four rares in roster order, and the super-rare for the airship", () => {
    expect(["w5-1", "w5-2", "w5-3", "w5-4"].map((id) => PINNED_RARE[id])).toEqual(["captain-cumulus", "stormy", "dusky", "plume"]);
    expect(PINNED_RARE["w5-5"]).toBe("comet");
    for (const l of sky) expect(pinnedBaby(l.id)!.area).toBe("sky");
  });
});

describe("updraft signs and a safe start", () => {
  it("every updraft in Storm Tower gets a sign on each ledge beside its top, pointing away from the column", () => {
    const l = parsed("w5-3");
    const signs = updraftSigns(l);
    expect(signs).toHaveLength(6);
    for (const s of signs) {
      const below = l.tiles[s.ty + 1][s.tx];
      expect(below !== null && TILE_PROPS[below].standable).toBe(true);
      // the cell the sign points at is more ledge, and the cell behind it is the column
      expect(l.tiles[s.ty][s.tx + s.dir]).toBeNull();
      // the column is on the other side: the first updraft cell along the row below the ledge's top
      expect([1, 2].some((k) => l.tiles[s.ty + 1]?.[s.tx - s.dir * k] === "windUp" || l.tiles[s.ty]?.[s.tx - s.dir * k] === "windUp")).toBe(true);
    }
  });

  it("no walking minion can reach the start spot within ~5 s of idling (Peaks, Lagoon, Sky, and the Keep but w3b-2)", () => {
    const known = ["w1-5", "w2-1", "w2-2", "w2-3", "w2-5", "w3-2", "w3b-2"];
    for (const d of LEVELS) {
      if (known.indexOf(d.id) >= 0) continue;
      expect(walkersNearStart(parseLevel(d.rows)), d.id).toEqual([]);
    }
  });

  it("the start lint sees a Bunchling beside the start and ignores one across a gap, on another floor, or a flyer", () => {
    expect(walkersNearStart(parseLevel(["P..g.", "#####"])).length).toBe(1);
    expect(walkersNearStart(parseLevel(["P..g.", "##.##"])).length).toBe(0);
    expect(walkersNearStart(parseLevel(["P........g.", "###########"])).length).toBe(1);
    expect(walkersNearStart(parseLevel(["P.............g", "###############"])).length).toBe(0);
    expect(walkersNearStart(parseLevel(["....f.e.", "P.......", "########"])).length).toBe(0);
  });

  it("a walker penned on the start floor by walls is flagged at any distance (Storm Tower's old start pen)", () => {
    expect(walkersNearStart(parseLevel(["#P" + ".".repeat(14) + "g.#", "#".repeat(19)])).length).toBe(1);
    // open at the far end (a drop): only the reach rule applies
    expect(walkersNearStart(parseLevel(["#P" + ".".repeat(14) + "g..", "#".repeat(19)])).length).toBe(0);
  });

  it("a walker follows chained drops, cloud to cloud, down to the start floor (Cloud Steps' old start Bunchling)", () => {
    // upper cloud (cols 20-22) -> lower cloud (cols 15-18) -> the start floor (cols 0-14)
    const rows = [
      ".".repeat(20) + "g...",
      ".".repeat(20) + "+++.",
      ".".repeat(24),
      "." .repeat(15) + "++++" + ".".repeat(5),
      ".".repeat(24),
      "P" + ".".repeat(14) + ".".repeat(9),
      "#".repeat(15) + ".".repeat(9),
    ];
    expect(walkersNearStart(parseLevel(rows)).length).toBe(1);
    // the same upper cloud, with the lower one too far out to drop onto: safe
    const far = rows.slice();
    far[3] = ".".repeat(24);
    expect(walkersNearStart(parseLevel(far)).length).toBe(0);
  });

  it("a walker placed in the air is judged from where it lands", () => {
    // the Bunchling hangs 3 rows above the start floor, over it: it lands beside Arni
    expect(walkersNearStart(parseLevel(["..g...", "......", "......", "P.....", "######"])).length).toBe(1);
    // it hangs over a pit: lands far below, never on the start floor
    expect(walkersNearStart(parseLevel(["P....g", "###...", "###...", "######"])).length).toBe(0);
  });

  it("a walker on a ledge that overhangs the start floor is flagged (Cloud Steps' old cloud)", () => {
    // ledge over cols 10-13; the start floor runs to col 12
    expect(walkersNearStart(parseLevel([".".repeat(10) + "g...", ".".repeat(10) + "++++", "P" + ".".repeat(13), "#".repeat(13) + "."])).length).toBe(1);
    // the ledge is well right of where the start floor ends
    expect(walkersNearStart(parseLevel([".".repeat(14) + "g...", ".".repeat(14) + "++++", "P" + ".".repeat(17), "#".repeat(7) + ".".repeat(11)])).length).toBe(0);
  });
});

describe("The Airship Chase deck", () => {
  it("draws the safe deck stretch as the airship from the chase's stop column", () => {
    const def = LEVELS.filter((l) => l.name === "The Airship Chase")[0];
    expect(def.deckFromCol).toBe(def.chase?.stopCol);
  });
});
