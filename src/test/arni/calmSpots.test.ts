import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { CALM_MS, calmSpotProblems } from "../../lib/arni/level/calmLint.js";

/** The calm-spot lint: no foe can hurt an idle Arni within CALM_MS of his arriving at the start or a checkpoint. */
const calm = (rows: string[]) => calmSpotProblems(parseLevel(rows));
const floor = (n: number) => "#".repeat(n);
/** One row of level on a floor of its own length. */
const flat = (row: string) => calm([row, floor(row.length)]);

describe("calm spots: the lint's model", () => {
  it("a respawn must be calm for 3 s", () => {
    expect(CALM_MS).toBe(3000);
  });

  it("walkers: a bunchling 4 tiles away reaches the spot in 3 s, one 6 tiles away does not", () => {
    expect(calm(["P...g.....", floor(10)]).map((p) => p.kind)).toEqual(["bunchling"]);
    expect(calm(["P......g..", floor(10)])).toEqual([]);
    // a bruiser (50 px/s) is slower: 3 tiles flagged, 4 not
    expect(calm(["P..b......", floor(10)]).length).toBe(1);
    expect(calm(["P...b.....", floor(10)]).length).toBe(0);
  });

  it("walkers: a wall or a pit between stops them, but a ledge-blind bunchling drops off a ledge and walks on", () => {
    expect(calm(["P..#g.....", floor(10)])).toEqual([]);
    expect(calm(["P...g.....", "##.#######"])).toEqual([]); // a pit between
    // a bunchling on a block above and beside the start: it steps off and walks to him
    expect(calm(["..........", "...g......", "P..###....", floor(10)]).length).toBe(1);
    // a bruiser turns at the ledge, so it never drops
    expect(calm(["..........", "...b......", "P..###....", floor(10)]).length).toBe(0);
  });

  it("walkers at a checkpoint count too, and so does a foe placed right on top of one", () => {
    const rows = ["P.........C.g....", floor(17)];
    expect(calm(rows).map((p) => p.at)).toEqual(["checkpoint 10,0"]);
    expect(calm(["P.........C.m....", floor(17)]).length).toBe(1); // 2 tiles: on top of it
    expect(calm(["P.........C...m..", floor(17)]).length).toBe(0); // a mush (45 px/s) 4 tiles off
  });

  it("chargers: a Peelback sees 7 tiles, walks, winds up and dashes, so 10 tiles is calm and 8 is not", () => {
    expect(flat("P.......y.....").length).toBe(1);
    expect(flat("P.........y...").length).toBe(0);
    expect(flat("P..#....y.....").length).toBe(0); // a wall between
    expect(flat("P.......B.....").length).toBe(1); // a Billy Ram: 8 tiles
    expect(flat("P..........B..").length).toBe(0);
  });

  it("throwers: a Spotter wakes within 8 x 6 tiles and lobs; 9 tiles away, 7 rows apart or solid on its arc is calm", () => {
    expect(calm(["P.......s.", floor(10)]).length).toBe(1);
    expect(calm(["P.........s.", floor(12)]).length).toBe(0); // 9+ tiles
    // a tall wall on its arc: the peel dies in it
    const wall = Array(6).fill(".....#....");
    expect(calm([...wall, "P.......s.", floor(10)]).length).toBe(0);
    expect(calm(["P.......s.", floor(10)]).length).toBe(1);
    expect(calm(["P.........", floor(10), ...Array(7).fill(".........."), "......s...", floor(10)]).length).toBe(0); // 9 rows below
  });

  it("flyers: a Crownie shoots along a clear line from within sight, a Bananacopter's patrol sweeps its rows", () => {
    expect(calm(["P.....c...", floor(10)]).length).toBe(1);
    expect(calm(["P.........c.", floor(12)]).length).toBe(0);
    expect(calm(["P..#..c...", floor(10)]).length).toBe(0); // a wall in the line
    expect(calm(["P...e.....", floor(10)]).length).toBe(1);
    expect(calm(["P.......e.", floor(10)]).length).toBe(0); // beyond its 4-tile patrol
  });

  it("icicles: one hanging over the spot is flagged (landing under it sets it off)", () => {
    expect(calm(["#!########", "...P......", floor(10)]).length).toBe(0); // not over him
    expect(calm(["#####!####", "..........", ".....P....", floor(10)]).length).toBe(1);
  });

  it("a fainting goat is harmless and never flagged", () => {
    expect(calm(["PZ........", floor(10)])).toEqual([]);
  });
});

/**
 * Live Worlds 1-2 `rows` (unchanged, see CLAUDE.md: the live game stays as it is) with a foe that reaches an idle Arni within
 * CALM_MS. The preview maps must be clean; these exist only so the live game is not touched.
 */
const LIVE = "live map (unchanged): a foe that reaches an idle Arni within 3 s of a respawn";
const KNOWN_LIVE: Record<string, string> = Object.fromEntries(
  ["w1-1", "w1-2", "w1-3", "w1-4", "w1-5", "w2-1", "w2-2", "w2-3", "w2-4", "w2-5"].map((id) => [id, LIVE]),
);
/** A preview map that keeps one on purpose (keepK2.test.ts pins it). */
const KNOWN_PREVIEW: Record<string, string> = {
  "w3b-2": "the ram pen is the design: the Billy Ram paws 0.7 s first, 3 tiles from the checkpoint",
};

const played = () =>
  LEVELS.flatMap((d, i) => [
    ...(d.previewRows ? [{ id: d.id, which: "previewRows", rows: d.previewRows, live: false }] : []),
    ...(i < LIVE_LEVEL_COUNT || !d.previewRows ? [{ id: d.id, which: "rows", rows: d.rows, live: i < LIVE_LEVEL_COUNT }] : []),
  ]);

describe("calm spots: every level", () => {
  it("no start or checkpoint (preview or live map) has a foe that hurts an idle Arni within 3 s, apart from the KNOWN ones", () => {
    const bad: string[] = [];
    for (const l of played()) {
      if ((l.live && KNOWN_LIVE[l.id]) || (!l.live && KNOWN_PREVIEW[l.id])) continue;
      for (const p of calm([...l.rows])) bad.push(`${l.id} ${l.which}: ${p.kind} at ${p.tx},${p.ty} onto ${p.at} (${p.why})`);
    }
    expect(bad).toEqual([]);
  });

  it("the KNOWN lists name only levels that still have a problem, and only live maps or the one kept pen", () => {
    for (const id of Object.keys(KNOWN_LIVE)) {
      const i = LEVELS.findIndex((l) => l.id === id);
      expect(i, id).toBeLessThan(LIVE_LEVEL_COUNT);
      expect(calm([...LEVELS[i].rows]).length, id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(KNOWN_PREVIEW)) {
      const d = LEVELS.find((l) => l.id === id)!;
      expect(calm([...d.rows]).length, id).toBeGreaterThan(0);
    }
  });

  it("every live map's problems are the ones above: the live rows are not edited to fix them", () => {
    expect(Object.keys(KNOWN_LIVE).length).toBe(10);
  });
});
