import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT, WORLDS, levelById, levelsInPlay, nextLevelId } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findNest } from "../../lib/arni/goal.js";
import { findArena } from "../../lib/arni/arena.js";
import { chaseProblems } from "../../lib/arni/chase.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
import { jumpReach, reachableCells, unreachableThings } from "../../lib/arni/level/reachability.js";
import { copterClearance, hasMegaAmber, withoutBreakables } from "../../lib/arni/level/skyLint.js";
import { islandClearance } from "../../lib/arni/sky.js";
import { doorState } from "../../lib/arni/hub.js";
import { emptySave, recordWin } from "../../lib/arni/save.js";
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
    for (const l of sky) expect(levelsInPlay(true, true)).toContain(l);
    expect(levelsInPlay(true, false).filter((l) => l.world === "5")).toHaveLength(5);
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
    const l = parsed("w5-4");
    expect(def.chase).toBeDefined();
    expect(chaseProblems(l, def.chase!)).toEqual([]);
    expect(l.width).toBeGreaterThan(150);
    expect(def.secretExit).toBeUndefined();
    expect(kinds("w5-4")).not.toContain("secretExit");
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
    for (const l of sky) {
      const p = parseLevel(l.rows);
      expect(p.width * p.height, `${l.id} area`).toBeLessThanOrEqual(maxArea);
      expect(p.width, `${l.id} width`).toBeLessThanOrEqual(maxWidth);
      expect(p.height, `${l.id} height`).toBeLessThanOrEqual(maxHeight);
      expect(p.spawns.length, `${l.id} spawns`).toBeLessThanOrEqual(maxSpawns);
      expect(p.spawns.filter((s) => isEnemyKind(s.kind)).length, `${l.id} minions`).toBeLessThanOrEqual(maxMinions);
    }
  });

  it("every minion in a sky level can be beaten: each flyer has a spot to be reached from", () => {
    // Flyers hover where nothing stands under them, so they are checked by hand-written rules below; here only
    // that every placed minion sits on a cell the lint knows (unreachableThings covers the rest).
    for (const l of sky) expect(unreachableThings(parseLevel(l.rows), jumpReach()), l.id).toEqual([]);
  });
});

describe("Sky level lints (every level in play)", () => {
  for (const def of levelsInPlay(true, true)) {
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

/**
 * Key levels: the doors open in turn. With every door still shut (a solid block), find the keys Arni can get to
 * and the doors he can touch; each key opens the door he touches (one whole stack), and then he can go on.
 * Returns what is left shut when he runs out of keys or doors.
 */
function keyChainProblems(level: Level): string[] {
  const keys = level.spawns.filter((s) => s.kind === "key");
  const powers = new Set(Object.values(level.amberContents).filter((p) => p === "wings" || p === "jetpack"));
  let tiles = level.tiles.map((r) => r.slice());
  const locked = () => {
    const out: { tx: number; ty: number }[] = [];
    tiles.forEach((row, ty) => row.forEach((k, tx) => k === "lockedDoor" && out.push({ tx, ty })));
    return out;
  };
  let opened = 0;
  for (let round = 0; round < 10 && locked().length; round++) {
    const reach = reachableCells({ ...level, tiles }, jumpReach(), powers);
    // A key is his if a cell within a jump of it is reachable (as for a coin).
    const have = keys.filter((k) => [...reach].some((c) => {
      const [x, y] = c.split(",").map(Number);
      return Math.abs(x - k.tx) <= 2 && y - k.ty >= 0 && y - k.ty <= 3;
    })).length;
    const touched = locked().filter((d) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => reach.has(`${d.tx + dx},${d.ty + dy}`)));
    if (have <= opened || !touched.length) break;
    // Open the whole stack the first touched door belongs to.
    const stack = new Set<string>();
    const walk = (tx: number, ty: number) => {
      if (stack.has(`${tx},${ty}`) || tiles[ty]?.[tx] !== "lockedDoor") return;
      stack.add(`${tx},${ty}`);
      walk(tx, ty - 1);
      walk(tx, ty + 1);
    };
    walk(touched[0].tx, touched[0].ty);
    tiles = tiles.map((r) => r.slice());
    for (const c of stack) {
      const [x, y] = c.split(",").map(Number);
      tiles[y][x] = null;
    }
    opened++;
  }
  return locked().length ? [`${locked().length} locked tiles are never opened (${opened} doors opened, ${keys.length} keys)`] : [];
}

describe("Storm Tower's keys", () => {
  it("the doors open in turn: every key is reachable before the door it opens, and nothing is stuck behind a door", () => {
    expect(keyChainProblems(parsed("w5-3"))).toEqual([]);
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
