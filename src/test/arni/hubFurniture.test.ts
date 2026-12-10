import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { FURNITURE, GOLDEN_NEST, furnitureAssetList, hasGoldenNest, ownedFurniture } from "../../lib/arni/hubFurniture.js";
import { FURNITURE_SPOTS } from "../../lib/arni/hubLayout.js";
import { emptySave } from "../../lib/arni/save.js";
import { SHOP_ITEMS } from "../../lib/arni/shop.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");

describe("hub furniture", () => {
  it("each piece has one of E2's reserved spots, and art that fits it", () => {
    expect(FURNITURE).toHaveLength(FURNITURE_SPOTS.length);
    const spots = FURNITURE.map((f) => f.spot);
    expect(new Set(spots).size).toBe(spots.length);
    for (const f of FURNITURE) {
      const spot = FURNITURE_SPOTS.filter((s) => s.id === f.spot)[0];
      expect(spot, f.id).toBeDefined();
      expect(f.width).toBeLessThanOrEqual(spot.width);
      expect(f.height).toBeLessThanOrEqual(spot.height);
    }
  });

  it("is sold in the shop and shows only once bought", () => {
    const sold = SHOP_ITEMS.filter((i) => i.kind === "furniture").map((i) => i.id);
    for (const f of FURNITURE) expect(sold, f.id).toContain(f.id);
    expect(sold).toContain(GOLDEN_NEST.id);
    expect(ownedFurniture(emptySave("w1-1"))).toEqual([]);
    const s = { ...emptySave("w1-1"), purchases: [FURNITURE[1].id, "hat-party"] };
    expect(ownedFurniture(s).map((f) => f.id)).toEqual([FURNITURE[1].id]);
  });

  it("the golden nest replaces the nest's look once bought", () => {
    expect(hasGoldenNest(emptySave("w1-1"))).toBe(false);
    expect(hasGoldenNest({ ...emptySave("w1-1"), purchases: [GOLDEN_NEST.id] })).toBe(true);
  });

  it("art loads from its own list, never the live manifest", () => {
    const list = furnitureAssetList();
    expect(list.map((a) => a.key).sort()).toEqual([...FURNITURE.map((f) => f.asset), GOLDEN_NEST.asset].sort());
    for (const a of list) {
      expect(a.key.startsWith("decor-"), a.key).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";
      expect(xmlProblem(src), a.file).toBeNull();
      expect(safariProblems(src), a.file).toEqual([]);
      expect(src, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
    }
  });

  it("the golden nest is the same size as the nest it replaces", () => {
    expect(GOLDEN_NEST.width).toBe(ASSETS["hub-nest"].width);
    expect(GOLDEN_NEST.height).toBe(ASSETS["hub-nest"].height);
  });
});
