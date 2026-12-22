import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { CONCERT_ART, concertAssetList } from "../../lib/arni/concertArt.js";
import { GALLERY_ART, GALLERY_PALETTES, galleryAssetList, galleryTilesOf } from "../../lib/arni/galleryArt.js";
import { PEAKS_ART } from "../../lib/arni/peaksArt.js";
import { concertFiles } from "../../../scripts/arni/concert-draw.ts";
import { galleryFiles } from "../../../scripts/arni/gallery-draw.ts";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const gallery = galleryAssetList();
const concert = concertAssetList();
const all = [...gallery, ...concert];

describe("gallery and concert art lists", () => {
  it("lists every key exactly once, and every tile of each palette", () => {
    const keys = all.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(gallery.length).toBe(GALLERY_PALETTES.reduce((n, p) => n + galleryTilesOf(p).length, 0) + Object.keys(GALLERY_ART).length);
    expect(concert.map((a) => a.key).sort()).toEqual(Object.values(CONCERT_ART).sort());
  });

  it("namespaces gallery keys so they never collide with live or peaks art", () => {
    const taken = new Set<string>([...Object.keys(ASSETS), ...Object.values(PEAKS_ART)]);
    for (const a of gallery) {
      expect(a.key.startsWith("gallery-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
    }
  });
});

describe("gallery and concert SVGs", () => {
  for (const a of all) {
    describe(a.key, () => {
      const p = join(assetDir, a.file);
      it("exists and is well-formed, Safari-safe SVG of the listed size", () => {
        expect(existsSync(p), a.file).toBe(true);
        const src = readFileSync(p, "utf8");
        expect(xmlProblem(src)).toBeNull();
        expect(safariProblems(src)).toEqual([]);
        expect(src).toContain(`width="${a.width}" height="${a.height}"`);
      });
      it("stays small enough to load with the rest", () => {
        const limit = a.width * a.height >= 1280 * 200 ? 60_000 : 12_000;
        expect(statSync(p).size).toBeLessThan(limit);
      });
    });
  }

  it("has no logos, text or band names", () => {
    for (const a of all) {
      const src = readFileSync(join(assetDir, a.file), "utf8");
      expect(src, a.file).not.toMatch(/<text|<image|shinedown/i);
    }
  });

  it("sizes Brent's concert frames 128x160 and his portrait square", () => {
    for (const n of [1, 2, 3]) {
      const src = readFileSync(join(assetDir, `rocker/perform-${n}.svg`), "utf8");
      expect(src).toContain('width="128" height="160"');
    }
    expect(readFileSync(join(assetDir, "rocker/portrait.svg"), "utf8")).toContain('width="128" height="128"');
  });

  it("gives the painted minions the same canvas as their originals", () => {
    for (const m of ["banana-bunchling", "banana-peelback", "banana-spotter"]) {
      const orig = readFileSync(join(assetDir, `${m}.svg`), "utf8").match(/width="(\d+)" height="(\d+)"/);
      const painted = readFileSync(join(assetDir, `gallery/${m}.svg`), "utf8").match(/width="(\d+)" height="(\d+)"/);
      expect(painted?.slice(1)).toEqual(orig?.slice(1));
    }
  });

  it("every generated file matches the committed one (run: node scripts/arni/build-gallery.ts)", () => {
    for (const [rel, svg] of Object.entries({ ...galleryFiles(), ...concertFiles() })) {
      const p = join(assetDir, rel);
      expect(existsSync(p) ? readFileSync(p, "utf8") : "", `${rel} out of date`).toBe(svg);
    }
  });
});
