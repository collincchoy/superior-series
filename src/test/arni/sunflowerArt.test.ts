import { describe, expect, it } from "vitest";
import { ASSETS, cypressTrunk, spawnTextureKey, terrainTexture, themed } from "../../lib/arni/assets.js";
import { stemFoot } from "../../lib/arni/droop.js";
import { GALLERY_ART, galleryAssetList, galleryTileKey } from "../../lib/arni/galleryArt.js";
import { levelById } from "../../lib/arni/level/levels/index.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";

describe("painted minions in the Starry Encore themes", () => {
  const pairs = [
    ["banana-bunchling", GALLERY_ART.bananaBunchling],
    ["banana-peelback", GALLERY_ART.bananaPeelback],
    ["banana-spotter", GALLERY_ART.bananaSpotter],
  ] as const;

  for (const theme of ["sunflowers", "starry"] as const) {
    for (const [live, painted] of pairs) {
      it(`${theme} draws ${live} as ${painted}`, () => {
        expect(themed(live, theme)).toBe(painted);
      });
    }
  }

  it("keeps the live art in other themes", () => {
    for (const [live] of pairs) {
      expect(themed(live, "volcano")).toBe(live);
      expect(themed(live, "lagoon")).toBe(live);
    }
  });

  it("painted minions are the same size as the live ones (physics unchanged)", () => {
    const list = galleryAssetList();
    for (const [live, painted] of pairs) {
      const a = list.filter((x) => x.key === painted)[0];
      expect(a.width).toBe(ASSETS[live].width);
      expect(a.height).toBe(ASSETS[live].height);
    }
  });

  it("the sunflower spawn has its upright frame as its texture", () => {
    expect(spawnTextureKey("sunflower")).toBe(GALLERY_ART.sunflowerUpright);
  });
});

describe("sunflower stems (playtest 2026-12-21: they ended in mid-air)", () => {
  it("run down to the first ground below, or off the bottom of the level over a pit", () => {
    const l = parseLevel(["P..8....8.N", "...........", "####...####", "####...####"]);
    expect(stemFoot(l, { tx: 8, ty: 0 })).toBe(2);
    expect(stemFoot(parseLevel(["P..8..N", "##...##", "##...##"]), { tx: 3, ty: 0 })).toBe(3);
  });

  it("a flower standing right on the ground is planted there", () => {
    const l = parseLevel(["P..8..N", "#######"]);
    expect(stemFoot(l, { tx: 3, ty: 0 })).toBe(1);
  });

  it("thorns don't hold a stem up: it goes through them to the ground", () => {
    expect(stemFoot(parseLevel(["P..8..N", "##^^^##", "#######"]), { tx: 3, ty: 0 })).toBe(2);
  });
});

describe("Starry Night's cypress and the painted checkpoints", () => {
  const level = parseLevel(levelById("w4b-2")!.rows);
  const street = level.height - 2;

  it("ground above the street is the cypress; the street is the village hillside", () => {
    expect(terrainTexture("ground-top", "starry", level, street)).toBe(galleryTileKey("night", "ground-top"));
    expect(terrainTexture("ground-fill", "starry", level, street + 1)).toBe(galleryTileKey("night", "ground-fill"));
    expect(terrainTexture("ground-top", "starry", level, street - 3)).toBe(galleryTileKey("tree", "ground-top"));
    expect(terrainTexture("ground-crack", "starry", level, street - 1)).toBe(galleryTileKey("tree", "ground-fill"));
  });

  it("the tree stands on its trunk", () => {
    const trunk = cypressTrunk(level)!;
    expect(trunk.to - trunk.from).toBeGreaterThanOrEqual(4);
    for (let tx = trunk.from; tx <= trunk.to; tx++) expect(level.tiles[street - 1][tx]).toBe("ground");
    expect(cypressTrunk(parseLevel(["P.N", "...", "###", "###"]))).toBeNull();
  });

  it("no other theme grows one", () => {
    expect(terrainTexture("ground-top", "sunflowers", level, 3)).toBe(galleryTileKey("sun", "ground-top"));
    expect(terrainTexture("ground-top", "volcano", level, 3)).toBe("ground-top");
  });

  it("checkpoints are painted in both levels, the same size as the live ones", () => {
    for (const theme of ["sunflowers", "starry"] as const) {
      expect(themed("checkpoint", theme)).toBe(GALLERY_ART.checkpoint);
      expect(themed("checkpoint-on", theme)).toBe(GALLERY_ART.checkpointOn);
    }
    expect(themed("checkpoint", "volcano")).toBe("checkpoint");
    const a = galleryAssetList().filter((x) => x.key === GALLERY_ART.checkpoint)[0];
    expect([a.width, a.height]).toEqual([ASSETS.checkpoint.width, ASSETS.checkpoint.height]);
  });
});
