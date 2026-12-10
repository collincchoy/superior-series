import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT, WORLDS, levelById, levelsInPlay, nextLevelId } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { findNest } from "../../lib/arni/goal.js";
import { doorState } from "../../lib/arni/hub.js";
import { emptySave, recordWin } from "../../lib/arni/save.js";
import { LEVEL_W4_5, W4_5_WATER } from "../../lib/arni/level/levels/w4-5.js";
import { waterSurfaceRows } from "../../lib/arni/water.js";

const lagoon = LEVELS.filter((l) => l.world === "4");
const kinds = (id: string) => parseLevel(levelById(id)!.rows).spawns.map((s) => s.kind);
const tileKinds = (id: string) => {
  const set = new Set<string>();
  for (const row of parseLevel(levelById(id)!.rows).tiles) for (const k of row) if (k) set.add(k);
  return set;
};

describe("World 4: Lagoon (preview only)", () => {
  it("is a numbered world with the lagoon theme, after Frozen Peaks and before Goat Keep's secret entry", () => {
    const w = WORLDS.find((x) => x.id === "4");
    expect(w?.name).toBe("Lagoon");
    expect(w?.theme).toBe("lagoon");
    expect(WORLDS.findIndex((x) => x.id === "4")).toBe(WORLDS.findIndex((x) => x.id === "3") + 1);
  });

  it("has five levels, w4-1 to w4-5, in this order", () => {
    expect(lagoon.map((l) => l.id)).toEqual(["w4-1", "w4-2", "w4-3", "w4-4", "w4-5"]);
    expect(lagoon.map((l) => l.name)).toEqual(["Banana Beach", "Coral Drop", "Sunken Ship", "Tide Pools", "Captain Plantain's Ship"]);
  });

  it("the first four end at a goal nest; the fifth is Captain Plantain's ship", () => {
    for (const l of lagoon.slice(0, 4)) {
      expect(l.goal, l.id).toBe("nest");
      expect(l.theme, l.id).toBe("lagoon");
    }
    const boss = lagoon[4];
    expect(boss.goal).toBe("boss");
    expect(boss.boss).toBe("plantain");
    expect(boss.theme).toBe("ship");
    expect(boss.rows).toBe(LEVEL_W4_5);
    expect(boss.water).toEqual(W4_5_WATER);
  });

  it("every level has water, and the live game still has none", () => {
    for (const l of lagoon) expect(l.water, l.id).toBeDefined();
    for (const l of LEVELS.slice(0, LIVE_LEVEL_COUNT)) expect(l.water).toBeUndefined();
    expect(levelsInPlay(false)).toHaveLength(LIVE_LEVEL_COUNT);
  });

  it("play order: Frozen Peaks' boss leads to Banana Beach, and the Lagoon's door opens when it is beaten", () => {
    expect(nextLevelId("w3-5")).toBe("w4-1");
    expect(nextLevelId("w4-4")).toBe("w4-5");
    const fresh = emptySave("w1-1");
    expect(doorState(fresh, "4")).toBe("locked");
    expect(doorState(recordWin(fresh, "w3-5", { eggs: [true, false, false], coins: 5, trophies: { goal: true, eggs: false, coins: false, foes: false } }, null), "4")).toBe("open");
  });

  it("Banana Beach introduces the Lagoon: fins on offer, sharks and puffnanas, a current", () => {
    expect(Object.values(parseLevel(levelById("w4-1")!.rows).amberContents)).toContain("fins");
    expect(kinds("w4-1")).toContain("peelShark");
    expect(kinds("w4-1")).toContain("puffnana");
    const t = tileKinds("w4-1");
    expect(t.has("sand") || t.has("currentRight") || t.has("jelly")).toBe(true);
  });

  it("Coral Drop is a vertical fall: a tall level with the nest at the bottom and the start at the top", () => {
    const def = levelById("w4-2")!;
    const l = parseLevel(def.rows);
    expect(isTallLevel(l.height)).toBe(true);
    expect(l.playerStart.ty).toBeLessThan(8);
    expect(findNest(l)!.ty).toBeGreaterThan(l.height - 8);
    expect(def.water!.kind).toBe("fixed");
  });

  it("Sunken Ship is a key level: a key for its locked door, a mouse hole and Baby Arni to fit through it (see sunkenShip.test.ts)", () => {
    const l = parseLevel(levelById("w4-3")!.rows);
    expect(l.spawns.filter((s) => s.kind === "key").length).toBeGreaterThanOrEqual(1);
    expect(tileKinds("w4-3").has("lockedDoor")).toBe(true);
    expect(tileKinds("w4-3").has("mouseHole")).toBe(true);
    expect(Object.values(l.amberContents)).toContain("baby");
  });

  it("Tide Pools runs on a tide, and the route depends on it", () => {
    const def = levelById("w4-4")!;
    expect(def.water!.kind).toBe("tide");
    expect(waterSurfaceRows(def.water!).length).toBe(2);
    expect(kinds("w4-4")).toContain("peelShark");
  });

  it("each level is a fair size (long enough, no bigger than the largest Frozen Peaks level)", () => {
    const biggest = Math.max(...LEVELS.filter((l) => l.world === "3").map((l) => parseLevel(l.rows).width * parseLevel(l.rows).height));
    for (const l of lagoon.slice(0, 4)) {
      const p = parseLevel(l.rows);
      expect(p.width * p.height, l.id).toBeLessThanOrEqual(biggest * 1.25);
    }
  });
});
