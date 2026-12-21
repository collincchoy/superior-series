import { describe, expect, it } from "vitest";
import { ASSETS, spawnTextureKey, themed } from "../../lib/arni/assets.js";
import { GALLERY_ART, galleryAssetList } from "../../lib/arni/galleryArt.js";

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
