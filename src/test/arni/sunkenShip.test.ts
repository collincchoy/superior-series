import { describe, it, expect } from "vitest";
import { levelById, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { holeRoomCells, jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { levelBudgetProblems, levelScreens } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { eggIds } from "../../lib/arni/level/eggGuard.js";
import { isTallLevel } from "../../lib/arni/camera.js";
import { doorGroups, enoughKeys } from "../../lib/arni/mechanisms.js";
import { findNest } from "../../lib/arni/goal.js";

/** Sunken Ship (w4-3), redesigned in Milestone 7.6 (C3b): stacked decks, the key in a flooded bilge at the bottom, the door at the top. */
const def = levelById("w4-3")!;
const rows = levelRows(def, true);
const level = parseLevel(rows);
const surface = (def.water as { kind: "fixed"; surface: number }).surface;

const spawnsOf = (l: Level, kind: string) => l.spawns.filter((s) => s.kind === kind);
const ambersOf = (l: Level, power: string) => Object.keys(l.amberContents).filter((k) => l.amberContents[k] === power).map((k) => ({ tx: Number(k.split(",")[0]), ty: Number(k.split(",")[1]) }));

describe("Sunken Ship (w4-3): stacked decks", () => {
  it("is a tall level with the same id, name and three eggs as before", () => {
    expect(def.id).toBe("w4-3");
    expect(def.name).toBe("Sunken Ship");
    expect(def.theme).toBe("lagoon");
    expect(isTallLevel(level.height)).toBe(true);
    expect(level.height).toBeGreaterThan(level.width);
    expect(eggIds(rows)).toEqual(["0", "1", "2"]);
    expect(spawnsOf(level, "egg")).toHaveLength(3);
  });

  it("stacks at least three full decks above the waterline, with the flooded bilge below them", () => {
    expect(def.water).toEqual({ kind: "fixed", surface: surface });
    // a deck is a floor row that is mostly solid or one-way across the hull's inside
    const decks: number[] = [];
    for (let y = 0; y < surface; y++) {
      let n = 0;
      for (let x = 2; x < level.width - 2; x++) {
        const k = level.tiles[y][x];
        if (k && (TILE_PROPS[k].solid || TILE_PROPS[k].oneWay)) n++;
      }
      if (n >= (level.width - 4) * 0.6) decks.push(y);
    }
    expect(decks.length).toBeGreaterThanOrEqual(3);
    // decks are well apart: no two within 6 rows of each other
    for (let i = 1; i < decks.length; i++) expect(decks[i] - decks[i - 1]).toBeGreaterThanOrEqual(6);
    // the bilge is deep: a good part of the level is under the water line
    expect(level.height - surface).toBeGreaterThanOrEqual(level.height * 0.35);
  });

  it("starts on the top deck and ends in a nest behind a locked door at the top", () => {
    expect(level.playerStart.ty).toBeLessThan(surface / 2);
    const nest = findNest(level)!;
    expect(nest.ty).toBeLessThan(8);
    const doors = doorGroups(level);
    expect(doors.length).toBeGreaterThanOrEqual(1);
    for (const d of doors) for (const p of d) expect(p.ty).toBeLessThan(12);
    expect(enoughKeys(level)).toBe(true);
  });

  it("the key lies in the flooded bilge at the bottom, deeper than every other deck", () => {
    const keys = spawnsOf(level, "key");
    expect(keys.length).toBe(doorGroups(level).length);
    for (const k of keys) {
      expect(k.ty).toBeGreaterThan(surface);
      expect(k.ty).toBeGreaterThan(level.height * 0.75);
    }
  });

  it("everything is reachable while swimming, with the water as it is", () => {
    expect(unreachableThings(level, jumpReach(), surface)).toEqual([]);
  });

  it("the bilge is guarded by Peel Sharks and holds a hazard tile", () => {
    const sharks = spawnsOf(level, "peelShark");
    expect(sharks.length).toBeGreaterThanOrEqual(3);
    for (const s of sharks) expect(s.ty).toBeGreaterThan(surface);
    let hazards = 0;
    for (const r of level.tiles) for (const k of r) if (k && TILE_PROPS[k].hazard) hazards++;
    expect(hazards).toBeGreaterThan(0);
  });

  it("uses the old pieces in their Lagoon looks: a spotter, a bruiser, a mush, a crownie and crumbling planks", () => {
    const kinds = new Set(level.spawns.map((s) => s.kind));
    for (const k of ["spotter", "bruiser", "mush", "crownie"]) expect(kinds.has(k as never), k).toBe(true);
    expect(level.tiles.some((r) => r.indexOf("crumble") >= 0)).toBe(true);
  });
});

describe("Sunken Ship (w4-3): Baby Arni and the mouse-hole egg", () => {
  it("the Baby amber sits well away from every Puffnana, so he isn't popped as soon as he is a baby", () => {
    const baby = ambersOf(level, "baby");
    expect(baby).toHaveLength(1);
    const puffs = spawnsOf(level, "puffnana");
    expect(puffs.length).toBeGreaterThanOrEqual(2);
    for (const z of puffs) expect(Math.hypot(z.tx - baby[0].tx, z.ty - baby[0].ty)).toBeGreaterThanOrEqual(10);
  });

  it("a mouse hole leads to a room with an egg in it, and the room is only open to Baby Arni", () => {
    expect(level.tiles.some((r) => r.indexOf("mouseHole") >= 0)).toBe(true);
    const room = holeRoomCells(level);
    expect(spawnsOf(level, "egg").filter((e) => room.has(`${e.tx},${e.ty}`))).toHaveLength(1);
  });

  it("without the Baby amber the hole egg can't be reached; with it, nothing is out of reach", () => {
    const noBaby = rows.map((r) => r.replace("r", "."));
    const lost = unreachableThings(parseLevel(noBaby), jumpReach(), surface);
    expect(lost.map((u) => u.what)).toContain("egg");
    expect(unreachableThings(level, jumpReach(), surface)).toEqual([]);
  });

  it("the baby amber can be bonked from a floor on the way (it hangs within a jump of a standable cell)", () => {
    const [a] = ambersOf(level, "baby");
    let floorBelow = false;
    for (let dy = 2; dy <= 4; dy++) {
      const k = level.tiles[a.ty + dy]?.[a.tx];
      if (k && TILE_PROPS[k].standable) floorBelow = true;
    }
    expect(floorBelow).toBe(true);
  });
});

describe("Sunken Ship (w4-3): the budget", () => {
  it("meets the World 4 band, has at least 4 minions, a hazard tile and checkpoints 35 or more rows apart", () => {
    expect(levelBudgetProblems(def, level)).toEqual([]);
    const n = placedMinions(level);
    expect(n).toBeGreaterThanOrEqual(4);
    const screens = levelScreens(level);
    expect(n / screens).toBeGreaterThanOrEqual(1.5);
    expect(n / screens).toBeLessThanOrEqual(2.5);
    const cps = spawnsOf(level, "checkpoint").map((c) => c.ty).sort((a, b) => a - b);
    expect(cps.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < cps.length; i++) expect(cps[i] - cps[i - 1]).toBeGreaterThanOrEqual(35);
  });

  it("hands out its powers where they're used: fins just before the bilge, a classic amber among the minions", () => {
    const fins = ambersOf(level, "fins");
    const fire = ambersOf(level, "fire");
    expect(fins).toHaveLength(1);
    expect(fire.length).toBeGreaterThanOrEqual(1);
    // fins sit above the water, within two screens (22 rows) of the first dive
    expect(fins[0].ty).toBeLessThan(surface);
    expect(surface - fins[0].ty).toBeLessThanOrEqual(22);
    // no fire amber alongside a jet pack, dig claws or ice breath
    const powers = Object.values(level.amberContents);
    for (const p of ["jetpack", "dig", "iceBreath"]) expect(powers).not.toContain(p);
  });
});

describe("Sunken Ship (w4-3): the baby's walk", () => {
  it("no minion stands on the floor between the Baby amber and the mouse hole (one bump would cost him the egg)", () => {
    const [a] = ambersOf(level, "baby");
    let holeX = 0;
    level.tiles.forEach((r) => r.forEach((k, x) => { if (k === "mouseHole") holeX = x; }));
    const lo = Math.min(a.tx, holeX);
    const hi = Math.max(a.tx, holeX);
    const hole = level.tiles.findIndex((r) => r[holeX] === "mouseHole");
    for (const s of level.spawns) {
      if (!(s.tx >= lo && s.tx <= hi)) continue;
      // the stretch is the floor row of the hole and the rows above it up to the amber
      if (s.ty <= hole && s.ty >= a.ty - 1) expect(s.kind, `${s.kind} at ${s.tx},${s.ty}`).not.toMatch(/^(bunchling|peelback|bruiser|spotter|mush|crownie|puffnana|peelShark)$/);
    }
  });
});
