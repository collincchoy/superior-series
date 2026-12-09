import { describe, it, expect } from "vitest";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { themed } from "../../lib/arni/assets.js";
import { songForLevel } from "../../lib/arni/audio/music.js";
import { WORLDS, levelById } from "../../lib/arni/level/levels/index.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { ASSETS } from "../../lib/arni/assets.js";
import { TUNING } from "../../lib/arni/tuning.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { bodyFor } from "../../lib/arni/player.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { jumpReach } from "../../lib/arni/level/reachability.js";

const sizeOf = (key: string) =>
  [...peaksAssetList(), ...peaksExtraAssetList()].filter((a) => a.key === key)[0] ??
  (key in ASSETS ? ASSETS[key as keyof typeof ASSETS] : undefined);

describe("World 3: Frozen Peaks", () => {
  it("is a world in the Peaks theme", () => {
    expect(WORLDS.filter((w) => w.id === "3")[0]).toMatchObject({ name: "Frozen Peaks", theme: "peaks" });
  });

  it("plays the Peaks tune", () => {
    expect(songForLevel("peaks")).toBe("peaks");
    expect(songForLevel("volcano")).toBe("volcano");
    expect(songForLevel("factory")).toBe("factory");
  });

  it("draws its own snowy terrain, the same size as the volcano's", () => {
    expect(themed("ground-top", "peaks")).toBe("peaks-t-ground-top");
    expect(themed("branch-mid", "peaks")).toBe("peaks-t-ledge-mid");
    expect(themed("thorns", "peaks")).toBe("peaks-t-spikes");
    expect(themed("lava", "peaks")).toBe("peaks-t-slush");
    expect(themed("platform", "peaks")).toBe("peaks-t-platform");
    // Ice and the rest are already World 3's own.
    expect(themed("peaks-ice-top", "peaks")).toBe("peaks-ice-top");
    expect(themed("checkpoint", "peaks")).toBe("checkpoint");
  });

  it("v1's themes draw what they always drew", () => {
    expect(themed("ground-top", "volcano")).toBe("ground-top");
    expect(themed("ground-top", "factory")).toBe("f-ground-top");
  });
});

describe("backdrops", () => {
  it("v1's themes keep their sky and hills", () => {
    expect(backdropFor("volcano")).toMatchObject({ sky: "bg-sky", far: "bg-jungle" });
    expect(backdropFor("factory")).toMatchObject({ sky: "bg-factory-wall", far: "bg-factory" });
  });

  it("the Peaks have snowy mountains; a climb gets the cliff, a cave the cave", () => {
    expect(backdropFor("peaks")).toMatchObject({ sky: "peaks-bg-sky", far: "peaks-bg-mountains" });
    expect(backdropFor("peaks", "climb").far).toBe("peaks-x-bg-climb");
    expect(backdropFor("peaks", "cave")).toMatchObject({ sky: "peaks-x-bg-cave", far: "peaks-x-bg-cave-far" });
  });

  it("carries the far layer's height, whichever art list it comes from", () => {
    for (const b of [backdropFor("volcano"), backdropFor("peaks"), backdropFor("peaks", "climb"), backdropFor("peaks", "cave")]) {
      expect(b.farHeight).toBe(sizeOf(b.far)!.height);
      expect(sizeOf(b.sky)).toBeDefined();
    }
  });

  it("The Big Climb uses the cliff backdrop", () => {
    expect(levelById("w3-2")?.backdrop).toBe("climb");
  });
});

describe("The Big Climb with tiring claws", () => {
  it("rocks jut from both side walls, so no stretch of wall is much taller than one climb", () => {
    // Except a shaft (another wall within 3 tiles, to zig-zag up) or an updraft (the wind lifts him anyway).
    const rows = levelById("w3-2")!.rows;
    const climbTiles = Math.floor((TUNING.climbSpeed * TUNING.climbTireMs) / 1000 / TILE_SIZE);
    const w = rows[0].length;
    for (const [col, inward] of [[2, 1], [w - 3, -1]]) {
      let run = 0;
      let longest = 0;
      for (const row of rows) {
        const shaft = [1, 2, 3].some((d) => row[col + inward * d] === "#");
        run = row[col] === "#" || row[col] === "'" || shaft ? 0 : run + 1;
        longest = Math.max(longest, run);
      }
      expect(longest, `column ${col}`).toBeLessThanOrEqual(climbTiles + 4);
    }
  });
});

describe("The Big Climb's icy ledge", () => {
  // Ice is slippery, so a charged jump off it is hard to line up: the way up to
  // the next platform has to start with a step a normal jump can make.
  it("has a step above the ice that a normal jump reaches, and from it the scaffold is an easy hop", () => {
    const level = parseLevel(levelById("w3-2")!.rows);
    const R = jumpReach();
    const iceRow = level.tiles.findIndex((row) => row.indexOf("ice") >= 0);
    const iceStand = iceRow - 1;
    const iceCols = level.tiles[iceRow].map((k, x) => (k === "ice" ? x : -1)).filter((x) => x >= 0);
    // A one-way step within a normal jump of the ice, over the ice itself.
    const step = level.tiles.findIndex((row, y) => y < iceStand && iceCols.some((x) => row[x] === "branch") && iceStand - (y - 1) <= R.rise);
    expect(step, "a step within a normal jump above the ice").toBeGreaterThan(0);
    const stepStand = step - 1;
    // The scaffold up and to the left is one short hop from the step.
    const scaffoldRow = level.tiles.findIndex((row, y) => y <= stepStand && y > 0 && row.slice(7, 12).every((k) => k === "branch"));
    expect(scaffoldRow, "the scaffold left of the step").toBeGreaterThan(0);
    expect(stepStand - (scaffoldRow - 1)).toBeLessThanOrEqual(R.rise);
  });

  // Thin ice gives way 0.8 s after Arni steps on it, less than a charged jump takes to charge,
  // so every thin-ice strip needs a step a normal jump reaches: no charged jump off it.
  it("every thin-ice strip has a step within a normal jump above it", () => {
    const level = parseLevel(levelById("w3-2")!.rows);
    const R = jumpReach();
    const strips: { row: number; cols: number[] }[] = [];
    level.tiles.forEach((row, y) => {
      const cols = row.map((k, x) => (k === "thinIce" ? x : -1)).filter((x) => x >= 0);
      if (cols.length) strips.push({ row: y, cols });
    });
    expect(strips.length).toBeGreaterThanOrEqual(2);
    for (const { row, cols } of strips) {
      const stand = row - 1;
      const step = level.tiles.findIndex((r, y) => y < stand && stand - (y - 1) <= R.rise && cols.some((x) => r[x] === "branch"));
      expect(step, `a step above the thin ice in row ${row}`).toBeGreaterThan(0);
    }
  });
});

describe("The Big Climb's left gap", () => {
  const rows = () => levelById("w3-2")!.rows;
  // The ledge under the middle checkpoint: the row just below the first "C" checkpoint's standing row, on the left.
  const ledgeRow = () => {
    const c = rows().findIndex((r) => r.indexOf("C") >= 0);
    return c + 1;
  };

  it("the hole in the ledge under the checkpoint is wide enough for Arni to pass, with room to spare", () => {
    const row = rows()[ledgeRow()];
    let holeStart = 2;
    while (row[holeStart] === ".") holeStart++;
    const hole = holeStart - 2;
    const arniTiles = bodyFor("stand").width / TILE_SIZE;
    expect(hole).toBeGreaterThanOrEqual(Math.ceil(arniTiles + 1));
    // It stays a hole in a ledge, not the end of it: solid tiles follow, then open air on the right.
    expect(row.slice(holeStart, holeStart + 3)).toBe("###");
  });

  it("the pocket under the ledge has an egg and a gem trail worth the trip, and the level keeps its 3 eggs", () => {
    const level = parseLevel(rows());
    const eggs = level.spawns.filter((s) => s.kind === "egg");
    expect(eggs.length).toBe(3);
    const top = ledgeRow() + 1;
    const inPocket = (s: { tx: number; ty: number }) => s.tx >= 2 && s.tx <= 7 && s.ty >= top && s.ty < top + 5;
    expect(eggs.filter(inPocket).length).toBe(1);
    const gems = level.spawns.filter((s) => s.kind === "coin" && inPocket(s));
    expect(gems.length).toBeGreaterThanOrEqual(3);
  });
});
