import { describe, it, expect } from "vitest";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_PROPS } from "../../lib/arni/level/legend.js";
import { digTarget, digTile } from "../../lib/arni/blocks.js";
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

describe("digTarget", () => {
  it("digging down takes the sand under either foot, not only the middle", () => {
    // Two sand tiles under Arni; he stands across the seam, mostly over column 2.
    const shaft = parseLevel(["..P..", "##::#", "#####"]);
    const across = { left: 2 * T + 30, right: 2 * T + 74, top: T - 78, bottom: T };
    expect(digTarget(shaft, across, 1, true)).toEqual({ tx: 2, ty: 1, kind: "sand" });
    // With that one dug, he's still held up by column 3: dig that one next.
    expect(digTarget(digTile(shaft, 2, 1), across, 1, true)).toEqual({ tx: 3, ty: 1, kind: "sand" });
    // Only plain ground under him: nothing to dig.
    const rock = parseLevel(["..P..", "#####"]);
    expect(digTarget(rock, across, 1, true)).toBeNull();
  });

  it("digs the block Arni faces", () => {
    expect(digTarget(level, arni, 1, false)).toEqual({ tx: 3, ty: 1, kind: "sand" });
  });

  it("with the block at his feet gone, digs the one at head height, so he can walk through", () => {
    const tall = parseLevel(["...*.", "...*.", "..P*.", "#####"]);
    const b = { left: 2 * T + 10, right: 2 * T + 54, top: 3 * T - 78, bottom: 3 * T };
    expect(digTarget(tall, b, 1, false)).toEqual({ tx: 3, ty: 2, kind: "snow" });
    expect(digTarget(digTile(tall, 3, 2), b, 1, false)).toEqual({ tx: 3, ty: 1, kind: "snow" });
  });

  it("holding ↓ digs the block he stands on", () => {
    expect(digTarget(level, arni, 1, true)).toEqual({ tx: 2, ty: 2, kind: "snow" });
  });

  it("with nothing diggable ahead, digs down instead", () => {
    expect(digTarget(level, arni, -1, false)).toEqual({ tx: 2, ty: 2, kind: "snow" });
  });

  it("nothing to dig: null (stone isn't diggable)", () => {
    const stone = parseLevel([".#P#.", "#####"]);
    const a = { left: 2 * T + 10, right: 2 * T + 54, top: T - 78, bottom: T };
    expect(digTarget(stone, a, 1, false)).toBeNull();
    expect(digTarget(stone, a, 1, true)).toBeNull();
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
