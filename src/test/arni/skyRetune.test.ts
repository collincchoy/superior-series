import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { keyRouteProblems } from "../../lib/arni/level/towerLint.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { themed } from "../../lib/arni/assets.js";
import { SKY_TERRAIN, skyAssetList } from "../../lib/arni/skyArt.js";
import { enoughKeys } from "../../lib/arni/mechanisms.js";

const SKY_RETUNED = ["w5-1", "w5-2", "w5-3"] as const;
const parsed = (id: string): Level => parseLevel(levelById(id)!.rows);
const countOf = (l: Level, kind: string) => l.spawns.filter((s) => s.kind === kind).length;

describe("C4a Sky retune: Cloud Steps, Skyfall and Storm Tower", () => {
  it("each holds a hazard tile, and its checkpoints keep their distance", () => {
    for (const id of SKY_RETUNED) {
      const l = parsed(id);
      const hazards = l.tiles.flat().filter((k) => k !== null && TILE_PROPS[k].hazard).length;
      expect(hazards, `${id} hazard tiles`).toBeGreaterThan(0);
      const tall = l.height > l.width;
      const at = l.spawns.filter((s) => s.kind === "checkpoint").map((s) => (tall ? s.ty : s.tx)).sort((a, b) => a - b);
      expect(at.length, `${id} checkpoints`).toBeGreaterThanOrEqual(1);
      for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1], `${id} checkpoints ${at.join(",")}`).toBeGreaterThanOrEqual(35);
    }
  });

  it("Storm Tower comes down from 22 minions to the World 5 band (about 9 to 14)", () => {
    const n = placedMinions(parsed("w5-3"));
    expect(n).toBeGreaterThanOrEqual(9);
    expect(n).toBeLessThanOrEqual(14);
  });

  it("each of the three flies a Crownie (the flyer with the Sky look)", () => {
    for (const id of SKY_RETUNED) {
      const l = parsed(id);
      const crownies = l.spawns.filter((s) => s.kind === "crownie");
      expect(crownies.length, id).toBeGreaterThan(0);
      // a flyer hangs in the air: nothing under it
      for (const c of crownies) {
        const under = l.tiles[c.ty + 1]?.[c.tx];
        expect(under === null || under === undefined || !TILE_PROPS[under].standable, `${id} crownie ${c.tx},${c.ty} floats`).toBe(true);
      }
    }
  });

  it("World 5 keeps a classic-power amber (sword, pound or fire), and no fire shares a level with a jet pack", () => {
    const powers = ["w5-1", "w5-2", "w5-3"].flatMap((id) => Object.values(parsed(id).amberContents));
    expect(powers.some((p) => p === "sword" || p === "pound" || p === "fire")).toBe(true);
    for (const id of SKY_RETUNED) {
      const p = Object.values(parsed(id).amberContents);
      if (p.indexOf("jetpack") >= 0) expect(p).not.toContain("fire");
    }
  });

  it("Cloud Steps hands out its sword before foes it pops: a copter or balloon within two screens", () => {
    const l = parsed("w5-1");
    const at = Object.keys(l.amberContents).filter((k) => l.amberContents[k] === "sword").map((k) => Number(k.split(",")[0]));
    expect(at.length).toBe(1);
    const near = l.spawns.filter((s) => (s.kind === "bananacopter" || s.kind === "balloonBunch") && s.tx >= at[0] && s.tx <= at[0] + 40);
    expect(near.length).toBeGreaterThan(0);
  });

  it("everything stays reachable and the slam opens nothing early", () => {
    for (const id of SKY_RETUNED) {
      expect(unreachableThings(parsed(id), jumpReach()), id).toEqual([]);
      expect(slamOpens(parsed(id)), id).toEqual([]);
    }
  });

  it("keeps the eggs (3 each, in their old places)", () => {
    const eggs = (id: string) => parsed(id).spawns.filter((s) => s.kind === "egg").map((s) => `${s.tx},${s.ty}`).sort();
    expect(countOf(parsed("w5-1"), "egg")).toBe(3);
    expect(countOf(parsed("w5-2"), "egg")).toBe(3);
    expect(countOf(parsed("w5-3"), "egg")).toBe(3);
    expect(eggs("w5-1")).toEqual(["102,3", "32,4", "48,2"]);
    expect(eggs("w5-2")).toEqual(["21,10", "21,35", "3,53"]);
    expect(eggs("w5-3")).toEqual(["15,8", "21,41", "9,29"]);
  });
});

describe("hazards are met from the top only", () => {
  it("every hurting tile in the three levels has solid ground under it, so a head bump from a room below can't hurt", () => {
    for (const id of SKY_RETUNED) {
      const l = parsed(id);
      l.tiles.forEach((row, ty) =>
        row.forEach((k, tx) => {
          if (k === null || !TILE_PROPS[k].hazard) return;
          const below = l.tiles[ty + 1]?.[tx];
          expect(below !== null && below !== undefined && TILE_PROPS[below].solid && !TILE_PROPS[below].hazard, `${id} hazard at ${tx},${ty} has open air under it`).toBe(true);
        }),
      );
    }
  });

  it("Storm Tower has a single checkpoint, on floor 3", () => {
    const cps = parsed("w5-3").spawns.filter((s) => s.kind === "checkpoint");
    expect(cps.map((c) => c.ty)).toEqual([25]);
  });

  it("Skyfall's spikes are on the start rock, in view before the drop, not at the bottom of a fall", () => {
    const l = parsed("w5-2");
    const hazards: number[] = [];
    l.tiles.forEach((row, ty) => row.forEach((k) => k !== null && TILE_PROPS[k].hazard && hazards.push(ty)));
    expect(hazards.length).toBeGreaterThan(0);
    for (const ty of hazards) expect(ty).toBeLessThan(12);
  });
});

describe("Storm Tower's switch gates", () => {
  const l = parsed("w5-3");
  const tiles = (kind: string) => l.tiles.flat().filter((k) => k === kind).length;
  const hasTrigger = l.spawns.some((s) => s.kind === "switch") || tiles("poundSwitch") > 0;

  it("has switch gates and a switch to open them (a whipped switch or a pound plate)", () => {
    expect(tiles("switchGate")).toBeGreaterThan(0);
    expect(hasTrigger).toBe(true);
  });

  it("the doors, keys and gates work through in turn to the nest", () => {
    expect(enoughKeys(l)).toBe(true);
    expect(keyRouteProblems(l)).toEqual([]);
  });

  it("a gate is a wall until its switch is reachable: the switch moved behind the gate strands the nest", () => {
    const rows = levelById("w5-3")!.rows.map((r) => r.split(""));
    // take out every trigger, then put one past the gate (the far left of Floor 4, where the gate keeps you out)
    let plateAt = -1;
    for (let tx = 0; tx < rows[16].length; tx++) if (rows[16][tx] === "_") { rows[16][tx] = "#"; plateAt = tx; }
    for (let ty = 0; ty < rows.length; ty++) for (let tx = 0; tx < rows[ty].length; tx++) if (rows[ty][tx] === "S") rows[ty][tx] = ".";
    const gates = rows.flatMap((r, ty) => r.map((c, tx) => ({ c, tx, ty }))).filter((t) => t.c === "G");
    const gateCol = Math.min(...gates.map((g) => g.tx));
    expect(plateAt).toBeGreaterThan(gateCol);
    const moved = rows.map((r) => r.slice());
    moved[16][gateCol - 2] = "_";
    expect(keyRouteProblems(parseLevel(moved.map((r) => r.join("")))).length).toBeGreaterThan(0);
    // with no trigger anywhere, also stuck
    expect(keyRouteProblems(parseLevel(rows.map((r) => r.join("")))).length).toBeGreaterThan(0);
  });
});

describe("the route lint opens switch gates once a switch is in reach", () => {
  it("a whip switch before a gate opens it; a gate with the switch beyond it stays shut", () => {
    const open = parseLevel(["P.S.G.N", "#######"]);
    expect(keyRouteProblems(open)).toEqual([]);
    const shut = parseLevel(["P..G.SN", "#######"]);
    expect(keyRouteProblems(shut).length).toBeGreaterThan(0);
    const none = parseLevel(["P..G..N", "#######"]);
    expect(keyRouteProblems(none).length).toBeGreaterThan(0);
  });

  it("a pound plate counts when Arni can drop onto it from above", () => {
    const open = parseLevel(["..........", "..........", "P.....GG.N", "###_######"]);
    // the plate is in the floor under col 3: standable from above
    expect(keyRouteProblems(open)).toEqual([]);
    const behind = parseLevel(["..G...", "P.G..N", "####_#"]);
    expect(keyRouteProblems(behind).length).toBeGreaterThan(0);
  });

  it("a plate under a low ceiling doesn't count: the slam needs 1.5 tiles of air over it", () => {
    const low = parseLevel(["..#.....", "P.....GN", "##_#####"]);
    expect(keyRouteProblems(low).length).toBeGreaterThan(0);
    const clear = parseLevel(["........", "P.....GN", "##_#####"]);
    expect(keyRouteProblems(clear)).toEqual([]);
  });
});

describe("a sky hazard of its own", () => {
  it("the Sky draws thorns as storm spikes, and no other theme changes", () => {
    expect(themed("thorns", "sky")).toBe(SKY_TERRAIN.spikes);
    for (const theme of ["volcano", "factory"] as const) expect(themed("thorns", theme)).not.toBe(SKY_TERRAIN.spikes);
    expect(themed("thorns", "volcano")).toBe("thorns");
  });

  it("the spikes art is listed and is a 64x64 Safari-safe SVG on disk", () => {
    const a = skyAssetList().find((x) => x.key === SKY_TERRAIN.spikes);
    expect(a).toBeDefined();
    expect([a?.width, a?.height]).toEqual([64, 64]);
    const path = join(__dirname, "../../../public/arni/assets", a!.file);
    expect(existsSync(path)).toBe(true);
    const src = readFileSync(path, "utf8");
    expect(src).toContain('viewBox="0 0 64 64"');
    expect(src).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
  });
});
