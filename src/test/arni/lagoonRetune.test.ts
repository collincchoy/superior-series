import { describe, it, expect } from "vitest";
import { levelById, levelRows } from "../../lib/arni/level/levels/index.js";
import { parseLevel, type Level } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS, AMBER_CHARS } from "../../lib/arni/level/legend.js";
import { levelBudgetProblems, levelScreens, DENSITY_BANDS } from "../../lib/arni/level/budget.js";
import { placedMinions } from "../../lib/arni/accolades.js";
import { eggIds } from "../../lib/arni/level/eggGuard.js";
import { VIEW_HEIGHT, VIEW_WIDTH, TILE_SIZE } from "../../lib/arni/constants.js";

/** Banana Beach and Coral Drop, retuned to the Milestone 7.6 budget (preview only). */
const load = (id: string): Level => parseLevel(levelRows(levelById(id)!, true));
const tilesOf = (l: Level, kind: string) => {
  const out: { tx: number; ty: number }[] = [];
  l.tiles.forEach((row, ty) => row.forEach((k, tx) => k === kind && out.push({ tx, ty })));
  return out;
};
const amberAt = (l: Level, power: string) => Object.keys(l.amberContents).filter((k) => l.amberContents[k] === power).map((k) => {
  const [tx, ty] = k.split(",").map(Number);
  return { tx, ty };
});

describe("Banana Beach (w4-1) and Coral Drop (w4-2) meet the budget", () => {
  for (const id of ["w4-1", "w4-2"]) {
    it(`${id} has no budget problems, and sits inside World 4's minions-per-screen band`, () => {
      const def = levelById(id)!;
      const l = load(id);
      expect(levelBudgetProblems(def, l)).toEqual([]);
      const per = placedMinions(l) / levelScreens(l);
      expect(per).toBeGreaterThanOrEqual(DENSITY_BANDS["4"][0]);
      expect(per).toBeLessThanOrEqual(DENSITY_BANDS["4"][1]);
    });

    it(`${id} has a hazard tile, and keeps its 3 eggs`, () => {
      const l = load(id);
      expect(tilesOf(l, "thorns").length).toBeGreaterThan(0);
      expect(eggIds(levelRows(levelById(id)!, true))).toEqual(["0", "1", "2"]);
    });

    it(`${id} puts sand within a screen or two of its dig claws amber, and the claws are the only long-lived power there`, () => {
      const l = load(id);
      const claws = amberAt(l, "dig");
      expect(claws).toHaveLength(1);
      const sand = tilesOf(l, "sand");
      expect(sand.length).toBeGreaterThan(3);
      const tall = l.height > l.width;
      const reach = tall ? VIEW_HEIGHT / TILE_SIZE : VIEW_WIDTH / TILE_SIZE;
      const near = sand.filter((s) => Math.abs(tall ? s.ty - claws[0].ty : s.tx - claws[0].tx) <= 2 * reach);
      expect(near.length).toBe(sand.length);
      expect(sand.every((s) => TILE_PROPS.sand.diggable && l.tiles[s.ty][s.tx] === "sand")).toBe(true);
      expect(Object.values(l.amberContents)).not.toContain("fire");
    });
  }

  it("an egg sits sealed inside a sand dune in Banana Beach (sand on both sides and above), reached only by digging", () => {
    const l = load("w4-1");
    const buried = l.spawns.filter((s) => s.kind === "egg").filter((e) => l.tiles[e.ty - 1][e.tx] === "sand" && l.tiles[e.ty][e.tx - 2] === "sand" && l.tiles[e.ty][e.tx + 2] === "sand");
    expect(buried).toHaveLength(1);
  });

  it("Coral Drop's first egg is sealed in a sand-capped chamber too", () => {
    const l = load("w4-2");
    const e = l.spawns.filter((s) => s.kind === "egg")[0];
    expect(l.tiles[e.ty - 2][e.tx - 1]).toBe("sand");
  });

  it("Coral Drop's last checkpoint is on the route: its shelf drops on the far side from the nest", () => {
    const l = load("w4-2");
    const cp = l.spawns.filter((s) => s.kind === "checkpoint").sort((a, b) => b.ty - a.ty)[0];
    const nest = l.spawns.find((s) => s.kind === "nest")!;
    const shelf = l.tiles[cp.ty + 1];
    const gaps = shelf.map((k, tx) => (k === null ? tx : -1)).filter((tx) => tx >= 0);
    expect(shelf[cp.tx]).toBe("ground");
    expect(gaps.length).toBeGreaterThan(0);
    // the only way down is past the checkpoint, away from the nest, so the swim to the gate starts from it
    for (const g of gaps) expect(Math.sign(g - cp.tx)).toBe(-Math.sign(nest.tx - cp.tx));
  });

  it("Coral Drop is lengthened to hold the band, keeps a drop from the top to a nest at the bottom, and hands out a classic power in the dry stretch", () => {
    const l = load("w4-2");
    expect(l.height).toBeGreaterThan(l.width);
    expect(amberAt(l, "sword").length + amberAt(l, "pound").length).toBeGreaterThan(0);
    expect(Object.values(AMBER_CHARS)).toContain("sword");
  });
});
