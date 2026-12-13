import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { digTargets, digTile } from "../../lib/arni/blocks.js";
import { TILE_SIZE as T } from "../../lib/arni/constants.js";
import { SPECIAL_TEST_LEVEL } from "../../lib/arni/level/levels/specialTestLevel.js";

// Arni stands at column 2 on snow; sand wall at column 3, stone at column 1.
const level = parseLevel([
  ".....",
  ".#P:.",
  "##*##",
]);
// Arni's body standing in cell (2,1).
const arni = { left: 2 * T + 10, right: 2 * T + 54, top: 1 * T + 64 - 78, bottom: 2 * T };

describe("snow and sand", () => {
  it("are solid ground that only dig claws can clear", () => {
    for (const k of ["snow", "sand"] as const) {
      expect(TILE_PROPS[k].solid).toBe(true);
      expect(TILE_PROPS[k].diggable).toBe(true);
      expect(TILE_PROPS[k].breakable).toBe(false);
    }
    expect(TILE_PROPS.ground.diggable).toBe(false);
    expect(level.tiles[2][2]).toBe("snow");
    expect(level.tiles[1][3]).toBe("sand");
  });
});

describe("digTargets (the shovel swoop)", () => {
  it("swooping down scoops the sand under both feet at once", () => {
    // Two sand tiles under Arni; he stands across the seam, mostly over column 2.
    const shaft = parseLevel(["..P..", "##::#", "#####"]);
    const across = { left: 2 * T + 30, right: 2 * T + 74, top: T - 78, bottom: T };
    expect(digTargets(shaft, across, 1, true)).toEqual([
      { tx: 2, ty: 1, kind: "sand" },
      { tx: 3, ty: 1, kind: "sand" },
    ]);
    // Only plain ground under him: nothing to dig.
    const rock = parseLevel(["..P..", "#####"]);
    expect(digTargets(rock, across, 1, true)).toEqual([]);
  });

  it("swooping ahead digs the block Arni faces", () => {
    expect(digTargets(level, arni, 1, false)).toEqual([{ tx: 3, ty: 1, kind: "sand" }]);
  });

  it("the shovel's reach matches its swing: a block a short step ahead still gets dug", () => {
    // Arni's nose is 40 px short of the sand wall in column 3.
    const short = { left: 2 * T - 20, right: 2 * T + 24, top: 2 * T - 78, bottom: 2 * T };
    expect(digTargets(level, short, 1, false)).toEqual([{ tx: 3, ty: 1, kind: "sand" }]);
  });

  it("swooping ahead clears his feet and head height in one go, so he can walk through", () => {
    const tall = parseLevel(["...*.", "...*.", "..P*.", "#####"]);
    const b = { left: 2 * T + 10, right: 2 * T + 54, top: 3 * T - 78, bottom: 3 * T };
    expect(digTargets(tall, b, 1, false)).toEqual([
      { tx: 3, ty: 2, kind: "snow" },
      { tx: 3, ty: 1, kind: "snow" },
    ]);
    // With his feet's block already gone, the swoop still gets the head-height one.
    expect(digTargets(digTile(tall, 3, 2), b, 1, false)).toEqual([{ tx: 3, ty: 1, kind: "snow" }]);
  });

  it("holding ↓ digs the block he stands on", () => {
    expect(digTargets(level, arni, 1, true)).toEqual([{ tx: 2, ty: 2, kind: "snow" }]);
  });

  it("with nothing diggable ahead, digs down instead", () => {
    expect(digTargets(level, arni, -1, false)).toEqual([{ tx: 2, ty: 2, kind: "snow" }]);
  });

  it("nothing to dig: empty (stone isn't diggable)", () => {
    const stone = parseLevel([".#P#.", "#####"]);
    const a = { left: 2 * T + 10, right: 2 * T + 54, top: T - 78, bottom: T };
    expect(digTargets(stone, a, 1, false)).toEqual([]);
    expect(digTargets(stone, a, 1, true)).toEqual([]);
  });

  it("digging clears the tile; anything else stays", () => {
    expect(digTile(level, 3, 1).tiles[1][3]).toBeNull();
    expect(digTile(level, 1, 1)).toBe(level);
  });
});

describe("the SPECIAL sandbox", () => {
  it("has a jet pack and dig claws to try, snow and sand to dig, and a goal nest", () => {
    const l = parseLevel(SPECIAL_TEST_LEVEL);
    const kinds = Object.keys(l.amberContents).map((k) => l.amberContents[k]);
    expect(kinds).toContain("jetpack");
    expect(kinds).toContain("dig");
    expect(l.tiles.some((r) => r.indexOf("snow") >= 0)).toBe(true);
    expect(l.tiles.some((r) => r.indexOf("sand") >= 0)).toBe(true);
    expect(l.spawns.some((s) => s.kind === "nest")).toBe(true);
  });
});
