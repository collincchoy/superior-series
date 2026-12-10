import { describe, it, expect } from "vitest";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { CALM_MS, calmSpotProblems } from "../../lib/arni/level/calmLint.js";
import { waterSurfaceRows, type WaterDef } from "../../lib/arni/water.js";

/** The calm-spot lint: no foe can hurt an idle Arni within CALM_MS of his arriving at the start or a checkpoint. */
const calm = (rows: string[]) => calmSpotProblems(parseLevel(rows));
const floor = (n: number) => "#".repeat(n);
/** One row of level on a floor of its own length. */
const flat = (row: string) => calm([row, floor(row.length)]);

describe("calm spots: the lint's model", () => {
  it("a respawn must be calm for 3 s", () => {
    expect(CALM_MS).toBe(3000);
  });

  it("walkers: a bunchling reaches the spot in 3 s from 5 tiles, and counts as 3 tiles nearer for having wandered, so 8 tiles is calm and 7 is not", () => {
    expect(calm(["P...g.....", floor(10)]).map((p) => p.kind)).toEqual(["bunchling"]);
    expect(flat("P......g....").length).toBe(1);
    expect(flat("P.......g...").length).toBe(0);
    // a bruiser (50 px/s) is slower: 6 tiles flagged, 7 not
    expect(flat("P.....b.....").length).toBe(1);
    expect(flat("P......b....").length).toBe(0);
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
    expect(calm(["P.........C......m..", floor(20)]).length).toBe(0); // a mush (45 px/s) 7 tiles off
  });

  it("chargers: a Peelback is judged 6 tiles nearer than placed (it is lured), so 15 tiles of clear floor is calm and 14 is not", () => {
    expect(flat("P.......y.....").length).toBe(1);
    expect(flat("P.............y.").length).toBe(1);
    expect(flat("P..............y").length).toBe(0);
    expect(flat("P..#....y.....").length).toBe(0); // a wall between
    expect(flat("P.......B.....").length).toBe(1); // a Billy Ram
    expect(flat("P...............B").length).toBe(0);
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
    expect(flat("P...........c.").length).toBe(0); // it flies 2 tiles toward him and still has no sight
    expect(flat("P........c...").length).toBe(1);
    // a block hides its placed tile from the spot, but it flies two tiles out of the shadow
    expect(calm(["....c.....", "...#......", "..........", "P.........", floor(10)]).length).toBe(1);
    expect(calm(["P..#..c...", floor(10)]).length).toBe(0); // a wall in the line
    expect(calm(["P...e.....", floor(10)]).length).toBe(1);
    expect(calm(["P.......e.", floor(10)]).length).toBe(0); // beyond its 4-tile patrol
  });

  it("snowpeel: the snowball lands short and rolls on to the spot (about 2.65 s)", () => {
    expect(flat("P......W..").length).toBe(1);
    expect(flat("P.........W.").length).toBe(0); // beyond its 8-tile wake
    expect(calm(["P..#...W..", floor(10)]).length).toBe(0); // the wall stops the ball
  });

  it("peel sharks: in the same water, within 3 rows, wall to wall; dry or 4 rows apart is calm", () => {
    const rows = ["..........", "..........", "..........", "..........", "..........", "P....T....", floor(10)];
    const sharks = (r: string[], water: number[]) => calmSpotProblems(parseLevel(r), undefined, water).filter((p) => p.kind === "peelShark").length;
    expect(sharks(rows, [1])).toBe(1);
    expect(sharks(rows, [])).toBe(0); // no water
    expect(sharks(rows, [6])).toBe(0); // the surface is below them
    // a shark on its row swims the whole run, so one at the far end of the same row counts (within 8 of the spot)
    expect(sharks([".....T....", "..........", "..........", "..........", "P.........", floor(10)], [0])).toBe(0); // 4 rows apart
    expect(sharks(["P..T......", floor(10)], [0])).toBe(1);
  });

  it("icicles: one hanging over the spot is flagged (landing under it sets it off)", () => {
    expect(calm(["#!########", "...P......", floor(10)]).length).toBe(0); // not over him
    expect(calm(["#####!####", "..........", ".....P....", floor(10)]).length).toBe(1);
  });

  it("a fainting goat is harmless and never flagged", () => {
    expect(calm(["PZ........", floor(10)])).toEqual([]);
  });
});

/** A fingerprint of a level's rows (djb2-xor), so a KNOWN live map that is edited fails its test. */
const hash = (rows: readonly string[]): string => {
  let h = 5381;
  for (const ch of rows.join("\n")) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
};

/**
 * Live Worlds 1-2 `rows` (unchanged: the live game stays as it is) with a foe that reaches an idle Arni within CALM_MS.
 * Each problem is pinned by kind, tile and spot, so a NEW offender on one of these maps still fails; `hash` pins the rows themselves.
 * The preview maps must be clean.
 */
const KNOWN_LIVE: Record<string, { hash: string; problems: string[] }> = {
  "w1-1": { hash: "823f78f", problems: ["peelback@81,11->checkpoint 85,11"] },
  "w1-2": { hash: "f21df4bd", problems: ["bunchling@61,9->checkpoint 57,11","peelback@53,11->checkpoint 57,11","peelback@94,11->checkpoint 99,11"] },
  "w1-3": { hash: "8ead1369", problems: ["bunchling@53,11->checkpoint 57,11","bunchling@123,11->checkpoint 127,11"] },
  "w1-4": { hash: "ae2cfded", problems: ["peelback@45,11->checkpoint 49,11","bruiser@122,11->checkpoint 126,11"] },
  "w1-5": { hash: "56715743", problems: ["bunchling@8,11->start 2,11","mush@58,11->checkpoint 62,11","bunchling@130,11->checkpoint 134,11"] },
  "w2-1": { hash: "f738199e", problems: ["bunchling@9,11->start 2,11","spotter@55,7->checkpoint 50,11","peelback@46,11->checkpoint 50,11","bunchling@111,11->checkpoint 115,11"] },
  "w2-2": { hash: "c29837a1", problems: ["bunchling@9,11->start 2,11","spotter@61,7->checkpoint 56,11","bruiser@52,11->checkpoint 56,11","bunchling@63,11->checkpoint 56,11","peelback@138,11->checkpoint 149,11","bunchling@145,11->checkpoint 149,11"] },
  "w2-3": { hash: "30b3f882", problems: ["bunchling@9,11->start 2,11","crownie@62,8->checkpoint 58,11","bunchling@54,11->checkpoint 58,11","mush@161,11->checkpoint 165,11"] },
  "w2-4": { hash: "10921dff", problems: ["spotter@43,7->checkpoint 49,11","mush@45,11->checkpoint 49,11","bruiser@132,11->checkpoint 136,11","mush@176,11->checkpoint 180,11"] },
  "w2-5": { hash: "4b24c5a6", problems: ["bunchling@9,11->start 2,11","crownie@51,8->checkpoint 60,11","mush@55,11->checkpoint 60,11","crownie@115,8->checkpoint 122,11","peelback@115,11->checkpoint 122,11","peelback@187,11->checkpoint 191,11","bunchling@196,11->checkpoint 191,11","peelback@187,11->checkpoint 200,11","bunchling@196,11->checkpoint 200,11","peelback@210,11->checkpoint 200,11"] },
};
/** Preview maps that keep a problem on purpose, pinned per spot. */
const KNOWN_PREVIEW: Record<string, { why: string; problems: string[] }> = {
  "w3b-2": { why: "the ram pen is the design: the Billy Ram paws 0.7 s first, 3 tiles from the checkpoint (keepK2.test.ts pins it)", problems: ["billyRam@34,27->checkpoint 37,27"] },
  "w3b-1": { why: "the checkpoint's floor is a 10-tile island between thorn beds: no spot on it is 8 tiles from the checkpoint for a kid", problems: ["kid@56,33->checkpoint 51,33", "kid@57,33->checkpoint 51,33"] },
  "w5-4": { why: "the checkpoint is on a 6-tile cloud: a Bruiser (50 px/s) 4 tiles away is the farthest it can stand", problems: ["bruiser@41,24->checkpoint 37,24"] },
};

const played = () =>
  LEVELS.flatMap((d, i) => [
    ...(d.previewRows ? [{ id: d.id, which: "previewRows", rows: d.previewRows, live: false, water: d.water }] : []),
    ...(i < LIVE_LEVEL_COUNT || !d.previewRows ? [{ id: d.id, which: "rows", rows: d.rows, live: i < LIVE_LEVEL_COUNT, water: d.water }] : []),
  ]);
const key = (p: { kind: string; tx: number; ty: number; at: string }) => `${p.kind}@${p.tx},${p.ty}->${p.at}`;
const problemsOf = (l: { rows: readonly string[]; water?: WaterDef }) => calmSpotProblems(parseLevel([...l.rows]), undefined, l.water ? waterSurfaceRows(l.water) : []).map(key);

describe("calm spots: every level", () => {
  it("no start or checkpoint (preview or live map) has a foe that hurts an idle Arni within 3 s, apart from the KNOWN ones (pinned per spot)", () => {
    const bad: string[] = [];
    for (const l of played()) {
      const known = l.live ? KNOWN_LIVE[l.id]?.problems : KNOWN_PREVIEW[l.id]?.problems;
      for (const k of problemsOf(l)) if (!known || known.indexOf(k) < 0) bad.push(`${l.id} ${l.which}: ${k}`);
    }
    expect(bad).toEqual([]);
  });

  it("each KNOWN entry is exactly the problem list the map has today (none is stale, none hides another)", () => {
    for (const l of played()) {
      const known = l.live ? KNOWN_LIVE[l.id]?.problems : KNOWN_PREVIEW[l.id]?.problems;
      if (known) expect(problemsOf(l).sort(), `${l.id} ${l.which}`).toEqual([...known].sort());
    }
    for (const id of Object.keys(KNOWN_LIVE)) expect(LEVELS.findIndex((l) => l.id === id), id).toBeLessThan(LIVE_LEVEL_COUNT);
  });

  it("the live maps are not edited: their rows match the fingerprint they had", () => {
    for (const [id, k] of Object.entries(KNOWN_LIVE)) expect(hash(LEVELS.find((l) => l.id === id)!.rows), id).toBe(k.hash);
  });
});
