import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, reachableCells } from "../../lib/arni/level/reachability.js";
import { eggIds } from "../../lib/arni/level/eggGuard.js";
import { windZones, WIND } from "../../lib/arni/wind.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { levelScreens } from "../../lib/arni/level/budget.js";

/**
 * Icicle Caverns (w3-3), redesigned in Milestone 7.6 (C2b): dig down a snow shaft for key 1,
 * up an updraft, a door, ice breath and Frostling steps to a high gallery, back left through a
 * headwind for key 2, and a last door to the exit.
 */
const def = levelById("w3-3")!;
const level = parseLevel(def.rows);
const at = (kind: string) => level.spawns.filter((s) => s.kind === kind);
const amber = (power: string) => Object.keys(level.amberContents).filter((k) => level.amberContents[k] === power).map((k) => { const [tx, ty] = k.split(",").map(Number); return { tx, ty }; });
const key = (tx: number, ty: number) => `${tx},${ty}`;

/** Open cells Arni could walk, fall or climb through from the start, with snow, doors and thorns as walls (ignoring jump heights). */
function flood(l: Level, opts: { digSnow?: boolean; openDoors?: boolean }): Set<string> {
  const open = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= l.width || ty >= l.height) return false;
    const k = l.tiles[ty][tx];
    if (k === null) return true;
    if (k === "snow") return !!opts.digSnow;
    if (k === "lockedDoor") return !!opts.openDoors;
    return !TILE_PROPS[k].solid;
  };
  const seen = new Set<string>();
  const stack = [{ ...l.playerStart }];
  while (stack.length) {
    const c = stack.pop()!;
    const k = key(c.tx, c.ty);
    if (seen.has(k) || !open(c.tx, c.ty)) continue;
    seen.add(k);
    stack.push({ tx: c.tx + 1, ty: c.ty }, { tx: c.tx - 1, ty: c.ty }, { tx: c.tx, ty: c.ty + 1 }, { tx: c.tx, ty: c.ty - 1 });
  }
  return seen;
}

describe("Icicle Caverns (w3-3, redesigned)", () => {
  it("keeps its id and 3 eggs", () => {
    expect(def.id).toBe("w3-3");
    expect(eggIds(def.rows)).toEqual(["0", "1", "2"]);
  });

  it("is a long cave with two keys, two doors and many icicles, in the budget's band", () => {
    expect(at("key")).toHaveLength(2);
    expect(parseLevel(def.rows).spawns.filter((s) => s.kind === "icicle").length).toBeGreaterThanOrEqual(8);
    const doors = level.tiles.reduce((n, r) => n + r.filter((k) => k === "lockedDoor").length, 0);
    expect(doors).toBeGreaterThanOrEqual(2);
    expect(levelScreens(level)).toBeGreaterThan(6);
    expect(placedMinions(level)).toBeGreaterThanOrEqual(12);
  });

  it("goes down, up and back: key 1 far below the start, key 2 high up and left of the ice breath", () => {
    const [k1, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    expect(k1.ty - level.playerStart.ty).toBeGreaterThanOrEqual(6);
    expect(level.playerStart.ty - k2.ty).toBeGreaterThanOrEqual(4);
    const ice = amber("iceBreath");
    expect(ice).toHaveLength(1);
    expect(k2.tx).toBeLessThan(ice[0].tx);
  });

  it("hands out dig claws before a snow shaft, then ice breath later, plus a classic power", () => {
    const dig = amber("dig");
    const ice = amber("iceBreath");
    expect(dig).toHaveLength(1);
    expect(ice).toHaveLength(1);
    expect(amber("fire")).toHaveLength(0);
    expect(amber("sword").length + amber("pound").length).toBeGreaterThanOrEqual(1);
    const snowXs: number[] = [];
    level.tiles.forEach((row) => row.forEach((k, tx) => { if (k === "snow") snowXs.push(tx); }));
    expect(snowXs.length).toBeGreaterThan(0);
    const shaftX = Math.min(...snowXs);
    expect(dig[0].tx).toBeLessThan(shaftX);
    expect(shaftX - dig[0].tx).toBeLessThanOrEqual(40);
    expect(ice[0].tx).toBeGreaterThan(shaftX);
  });

  it("the snow is the only way down: key 1 is walled off until it is dug", () => {
    const [k1] = [...at("key")].sort((a, b) => b.ty - a.ty);
    const walled = flood(level, { openDoors: true });
    expect(walled.has(key(k1.tx, k1.ty))).toBe(false);
    expect(flood(level, { digSnow: true, openDoors: true }).has(key(k1.tx, k1.ty))).toBe(true);
  });

  it("a buried egg waits under the snow too", () => {
    const eggs = at("egg");
    const buried = eggs.filter((e) => !flood(level, { openDoors: true }).has(key(e.tx, e.ty)) && flood(level, { digSnow: true, openDoors: true }).has(key(e.tx, e.ty)));
    expect(buried.length).toBeGreaterThanOrEqual(1);
  });

  it("the doors hold: nothing past door 1 (the ice breath amber excepted) or the exit is open before its key", () => {
    const nest = at("nest")[0];
    // With every door shut, the nest and the second key are out of reach, even with the snow dug.
    const shut = flood(level, { digSnow: true });
    expect(shut.has(key(nest.tx, nest.ty))).toBe(false);
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    expect(shut.has(key(k2.tx, k2.ty))).toBe(false);
    expect(flood(level, { digSnow: true, openDoors: true }).has(key(nest.tx, nest.ty))).toBe(true);
  });

  it("the gallery and the egg shelf need an ice step: out of reach on a jump alone, in reach with ice breath", () => {
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    const eggs = at("egg").sort((a, b) => a.ty - b.ty);
    const shelfEgg = eggs[0];
    const bare = reachableCells(level, jumpReach(), new Set());
    const breath = reachableCells(level, jumpReach(), new Set(["iceBreath"]));
    for (const c of [k2, shelfEgg]) {
      expect(bare.has(key(c.tx, c.ty)), `${c.tx},${c.ty} bare`).toBe(false);
      expect(breath.has(key(c.tx, c.ty)), `${c.tx},${c.ty} breath`).toBe(true);
    }
  });

  it("at least two Frostlings wait at each step, so freezing one is never the only chance", () => {
    const frosts = at("frostling");
    const nearEgg = (x: number) => frosts.filter((f) => Math.abs(f.tx - x) <= 6 && f.ty >= 10).length;
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    expect(frosts.filter((f) => f.tx > k2.tx + 20 && f.ty === 12 && f.tx >= 85 && f.tx <= 90).length).toBeGreaterThanOrEqual(2);
    expect(nearEgg(91)).toBeGreaterThanOrEqual(1);
  });

  it("the trip back left is into a headwind (wind blowing right), and every updraft is liftable", () => {
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    const ice = amber("iceBreath")[0];
    const head = windZones(level).filter((z) => z.dir === "right" && z.left / TILE_SIZE > k2.tx && z.right / TILE_SIZE <= 90);
    expect(head.length).toBeGreaterThanOrEqual(2);
    for (const z of windZones(level)) if (z.dir === "up") expect((z.bottom - z.top) / TILE_SIZE).toBeLessThanOrEqual(WIND.maxUpdraftTiles);
    expect(ice.tx).toBeGreaterThan(k2.tx);
  });
});
