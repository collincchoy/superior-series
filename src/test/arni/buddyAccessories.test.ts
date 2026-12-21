import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { BABIES, GOLDEN_BABY, type Baby, type BabySpecies } from "../../lib/arni/babies.js";
import { ACCESSORIES, ACCESSORY_LOAD_SCALE, accessoryAnchor, accessoryAssetList, accessoryKey, accessoryPlacement, accessorySpecies } from "../../lib/arni/buddyAccessories.js";
import { SHOP_ITEMS } from "../../lib/arni/shop.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const SPECIES: BabySpecies[] = ["raptor", "bolt", "woolly", "plesio", "ptero", "goat", "parasaur", "golden"];
const everyBaby: Baby[] = [...BABIES, GOLDEN_BABY];

describe("buddy accessories", () => {
  it("there are three, each sold in the shop, each with its art", () => {
    expect(ACCESSORIES).toHaveLength(3);
    const sold = SHOP_ITEMS.filter((i) => i.kind === "accessory").map((i) => i.id);
    for (const a of ACCESSORIES) expect(sold).toContain(a.id);
    for (const a of accessoryAssetList()) {
      expect(a.key.startsWith("buddyacc-"), a.key).toBe(true);
      expect(ASSETS[a.key as keyof typeof ASSETS]).toBeUndefined();
      expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
    }
    expect(accessoryAssetList().map((a) => a.key)).toEqual(ACCESSORIES.map((a) => accessoryKey(a.id)));
  });

  it("every buddy kind has a spot for every accessory, near its own sprite", () => {
    for (const sp of SPECIES) {
      for (const a of ACCESSORIES) {
        const p = accessoryAnchor(sp, a.anchor);
        expect(Number.isFinite(p.x) && Number.isFinite(p.y), `${sp} ${a.id}`).toBe(true);
        expect(p.x, `${sp} ${a.id}`).toBeGreaterThan(0);
        expect(p.x, `${sp} ${a.id}`).toBeLessThan(64);
        expect(p.y, `${sp} ${a.id}`).toBeGreaterThan(-12);
        expect(p.y, `${sp} ${a.id}`).toBeLessThan(64);
      }
    }
  });

  it("the halo floats above the head, the bow tie sits under it, the cape is on the back", () => {
    for (const sp of SPECIES) {
      const above = accessoryAnchor(sp, "above");
      const neck = accessoryAnchor(sp, "neck");
      const back = accessoryAnchor(sp, "back");
      expect(above.y, sp).toBeLessThan(neck.y);
      expect(back.x, sp).toBeLessThan(neck.x);
    }
  });

  it("a long-necked plesiosaur's head is higher, so its accessories move up", () => {
    expect(accessoryAnchor("plesio", "above", "long").y).toBeLessThan(accessoryAnchor("plesio", "above").y);
    expect(accessoryAnchor("plesio", "neck", "fin long").y).toBeLessThan(accessoryAnchor("plesio", "neck", "fin").y);
    expect(accessoryAnchor("raptor", "neck", "long")).toEqual(accessoryAnchor("raptor", "neck"));
  });

  it("a small baby is drawn smaller from its feet up, so its spots move in with it", () => {
    expect(accessoryAnchor("bolt", "above", undefined, 0.5)).toEqual({ x: 32 + (42 - 32) * 0.5, y: 64 - (64 - 2) * 0.5 });
    expect(accessoryAnchor("bolt", "above", undefined, 1)).toEqual(accessoryAnchor("bolt", "above"));
  });

  it("every baby in the game resolves to an anchor (including Rocco and every feature mix)", () => {
    for (const b of everyBaby) {
      for (const a of ACCESSORIES) {
        const p = accessoryAnchor(b.species, a.anchor, b.art.feature);
        expect(Number.isFinite(p.x + p.y), `${b.id} ${a.id}`).toBe(true);
      }
    }
  });

  it("in goat mode every buddy is drawn as a goat kid, so every accessory uses the goat's spots", () => {
    for (const sp of SPECIES) expect(accessorySpecies(sp, true)).toBe("goat");
    for (const sp of SPECIES) expect(accessorySpecies(sp, false)).toBe(sp);
    for (const a of ACCESSORIES) expect(accessoryAnchor(accessorySpecies("woolly", true), a.anchor)).toEqual(accessoryAnchor("goat", a.anchor));
  });
});

describe("where an accessory is drawn", () => {
  const img = { x: 100, y: 200, flip: false, angle: 0, sx: 1, sy: 1 };
  it("sits at the anchor relative to the buddy's feet (art is 64 px, drawn at 64 px)", () => {
    const p = accessoryPlacement({ x: 40, y: 30 }, img);
    expect(p.x).toBeCloseTo(100 + (40 - 32));
    expect(p.y).toBeCloseTo(200 + (30 - 64));
    expect(p.flip).toBe(false);
  });
  it("mirrors when the buddy faces left", () => {
    const p = accessoryPlacement({ x: 40, y: 30 }, { ...img, flip: true });
    expect(p.x).toBeCloseTo(100 - (40 - 32));
    expect(p.flip).toBe(true);
  });
  it("follows a squash and a wiggle of the buddy", () => {
    const squashed = accessoryPlacement({ x: 40, y: 30 }, { ...img, sy: 0.5 });
    expect(squashed.y).toBeCloseTo(200 + (30 - 64) * 0.5);
    expect(squashed.sy).toBeCloseTo(0.5);
    const tilted = accessoryPlacement({ x: 32, y: 14 }, { ...img, angle: 90 });
    // straight above the feet, turned a quarter clockwise: to the right of them
    expect(tilted.x).toBeCloseTo(100 + 50);
    expect(tilted.y).toBeCloseTo(200, 0);
    expect(tilted.angle).toBe(90);
  });
});

describe("accessory art", () => {
  for (const a of accessoryAssetList()) {
    const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";
    it(`${a.file} is well-formed, Safari-12 safe and the size the list says`, () => {
      expect(xmlProblem(src)).toBeNull();
      expect(safariProblems(src)).toEqual([]);
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      // The art is drawn at the baby art's size and loaded at twice that.
      expect(root).toContain(`viewBox="0 0 ${a.width / ACCESSORY_LOAD_SCALE} ${a.height / ACCESSORY_LOAD_SCALE}"`);
    });
  }
});
