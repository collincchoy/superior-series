import { describe, it, expect } from "vitest";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { jumpReach, reachableCells } from "../../lib/arni/level/reachability.js";
import { eggIds } from "../../lib/arni/level/eggGuard.js";
import { windZones, WIND } from "../../lib/arni/wind.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { isEnemyKind } from "../../lib/arni/combat.js";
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

  it("the way up to the gallery needs no minion: plain jumps up two one-way steps", () => {
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    const nest = at("nest")[0];
    const bare = { ...level, spawns: level.spawns.filter((s) => !isEnemyKind(s.kind)) };
    const reach = jumpReach();
    const cells = reachableCells(bare, reach, new Set());
    for (const c of [k2, nest]) expect(cells.has(key(c.tx, c.ty)), `${c.kind} with no minions`).toBe(true);
    // the steps are one-way, never a solid roof Arni has to squeeze under
    expect(level.tiles[11][87]).toBe("branch");
    expect(level.tiles[9][87]).toBe("branch");
  });

  it("every cell Arni can stand on in the level has 2 clear rows over it (he is 78 px tall: no crawling under a roof)", () => {
    const cells = reachableCells({ ...level, spawns: level.spawns.filter((s) => !isEnemyKind(s.kind)) }, jumpReach(), new Set());
    const low: string[] = [];
    for (const c of cells) {
      const [tx, ty] = c.split(",").map(Number);
      const above = level.tiles[ty - 1]?.[tx];
      // the top of an amber isn't somewhere to stand (it cracks), and snow digs away
      if (level.tiles[ty + 1]?.[tx] === "amber") continue;
      if (above != null && above !== "snow" && TILE_PROPS[above].solid) low.push(c);
    }
    expect(low).toEqual([]);
  });

  it("the egg shelf is in reach bare (a well-timed gust carries the jump over the gap; a super jump covers the same distance) and with ice breath", () => {
    const shelfEgg = at("egg").sort((a, b) => a.ty - b.ty)[0];
    const bare = reachableCells(level, jumpReach(), new Set());
    const breath = reachableCells(level, jumpReach(), new Set(["iceBreath"]));
    expect(bare.has(key(shelfEgg.tx, shelfEgg.ty))).toBe(true);
    expect(breath.has(key(shelfEgg.tx, shelfEgg.ty))).toBe(true);
  });

  it("two Frostlings wait on the islet under the shelf, and nothing mandatory depends on them", () => {
    const shelfEgg = at("egg").sort((a, b) => a.ty - b.ty)[0];
    const islet = at("frostling").filter((f) => f.ty === 12 && Math.abs(f.tx - shelfEgg.tx) <= 8);
    expect(islet.length).toBeGreaterThanOrEqual(2);
  });

  it("no hurting tile has an underside Arni can reach with a plain jump (a jump under the gallery thorns used to cost a heart)", () => {
    const rise = jumpReach().bonkRise;
    for (let ty = 0; ty < level.height; ty++)
      for (let tx = 0; tx < level.width; tx++) {
        const k = level.tiles[ty][tx];
        if (k === null || !TILE_PROPS[k].hazard) continue;
        for (let y = ty + 1; y < level.height; y++) {
          const below = level.tiles[y][tx];
          if (below !== null && TILE_PROPS[below].solid) break;
          const hasFloor = level.tiles[y + 1]?.[tx] != null && TILE_PROPS[level.tiles[y + 1][tx]!].standable;
          if (hasFloor) {
            expect(y - ty, `thorns at ${tx},${ty} over standing room at ${tx},${y}`).toBeGreaterThan(rise);
            break;
          }
        }
      }
  });

  it("every amber has free air above it and somewhere to stand within a plain jump below", () => {
    const rise = jumpReach().bonkRise;
    level.tiles.forEach((row, ty) =>
      row.forEach((k, tx) => {
        if (k !== "amber") return;
        const above = level.tiles[ty - 1]?.[tx];
        expect(above === null || (above !== undefined && !TILE_PROPS[above].solid), `amber ${tx},${ty} has rock above`).toBe(true);
        let stand = false;
        for (let d = 1; d <= rise; d++) {
          const cell = level.tiles[ty + d]?.[tx];
          const floor = level.tiles[ty + d + 1]?.[tx];
          if (cell === null && floor != null && TILE_PROPS[floor].standable) stand = true;
        }
        expect(stand, `amber ${tx},${ty}`).toBe(true);
      }),
    );
  });

  it("no minion waits within 6 columns behind a checkpoint, and every checkpoint stands on a floor", () => {
    for (const c of at("checkpoint")) {
      expect(level.tiles[c.ty + 1][c.tx] !== null, `checkpoint ${c.tx},${c.ty} floor`).toBe(true);
      for (const m of level.spawns) if (isEnemyKind(m.kind) && m.ty >= c.ty - 6 && m.ty <= c.ty + 6) expect(c.tx - m.tx > 6 || c.tx - m.tx < 0, `${m.kind} at ${m.tx},${m.ty} behind checkpoint ${c.tx}`).toBe(true);
    }
  });

  it("the trip back left is into a headwind (wind blowing right), and every updraft is liftable", () => {
    const [, k2] = [...at("key")].sort((a, b) => b.ty - a.ty);
    const ice = amber("iceBreath")[0];
    const head = windZones(level).filter((z) => z.dir === "right" && z.left / TILE_SIZE > k2.tx && z.right / TILE_SIZE <= 94);
    expect(head.length).toBeGreaterThanOrEqual(2);
    for (const z of windZones(level)) if (z.dir === "up") expect((z.bottom - z.top) / TILE_SIZE).toBeLessThanOrEqual(WIND.maxUpdraftTiles);
    expect(ice.tx).toBeGreaterThan(k2.tx);
  });
});
