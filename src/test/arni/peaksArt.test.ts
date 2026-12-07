import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { AVALANCHE_BODY_COLOUR, PEAKS_ART, peaksAssetList } from "../../lib/arni/peaksArt.js";
import { exitAssetList } from "../../lib/arni/exitArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { peaksTerrainAssetList } from "../../lib/arni/peaksTerrainArt.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = peaksAssetList();

describe("xmlProblem (the test's own helper)", () => {
  it("accepts well-formed SVG and rejects broken markup", () => {
    expect(xmlProblem('<svg viewBox="0 0 1 1"><g><path d="M0 0"/></g></svg>')).toBeNull();
    expect(xmlProblem('<svg><g></svg>')).not.toBeNull();
    expect(xmlProblem("<svg><path d=M0/></svg>")).not.toBeNull();
    expect(xmlProblem("<svg/><svg/>")).not.toBeNull();
  });
});

describe("Frozen Peaks art", () => {
  it("lists every texture in PEAKS_ART exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(PEAKS_ART).sort());
  });

  it("namespaces keys so they never collide with live or preview art", () => {
    const taken = new Set<string>([
      ...Object.keys(ASSETS),
      ...mechanismAssetList().map((a) => a.key),
      ...powerAssetList().map((a) => a.key),
      ...peaksExtraAssetList().map((a) => a.key),
      ...peaksTerrainAssetList().map((a) => a.key),
      ...exitAssetList().map((a) => a.key),
    ]);
    for (const a of list) {
      expect(a.key.startsWith("peaks-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
    }
  });

  it("keeps files under peaks/, relative to the assets dir", () => {
    for (const a of list) expect(a.file, a.key).toMatch(/^peaks\/[a-z0-9-]+\.svg$/);
  });

  it("has a file on disk for every texture", () => {
    for (const a of list) expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
  });

  it("uses tile-sized art for tiles", () => {
    const tiles = [
      PEAKS_ART.ice,
      PEAKS_ART.iceTop,
      PEAKS_ART.iceTopLeft,
      PEAKS_ART.iceTopRight,
      PEAKS_ART.iceTopSolo,
      PEAKS_ART.iceFill,
      PEAKS_ART.thinIce,
      PEAKS_ART.thinIceCracked,
      PEAKS_ART.thinIceBreaking,
      PEAKS_ART.frozenBlock,
    ];
    for (const key of tiles) {
      const a = list.find((x) => x.key === key);
      expect(a && [a.width, a.height], key).toEqual([64, 64]);
    }
    const icon = list.find((x) => x.key === PEAKS_ART.powerupIceBreath);
    expect(icon && [icon.width, icon.height]).toEqual([48, 48]);
  });

  it("sizes the avalanche and wind art for the playtest fixes", () => {
    const size = (key: string) => {
      const a = list.find((x) => x.key === key);
      return a ? [a.width, a.height] : null;
    };
    expect(size("peaks-avalanche-front")).toEqual([192, 256]);
    expect(size("peaks-avalanche-body")).toEqual([128, 128]);
    for (const key of ["peaks-avalanche-chunk-1", "peaks-avalanche-chunk-2", "peaks-avalanche-chunk-3"]) {
      const s = size(key);
      expect(s, key).not.toBeNull();
      for (const d of s ?? []) {
        expect(d, key).toBeGreaterThanOrEqual(32);
        expect(d, key).toBeLessThanOrEqual(48);
      }
    }
    expect(size("peaks-avalanche-puff")).toEqual([64, 64]);
    expect(size("peaks-wind-streak")).toEqual([160, 48]);
    expect(size("peaks-wind-flurry")).toEqual([24, 24]);
    expect(size("peaks-wind-arrow")).toEqual([48, 48]);
  });

  it("paints the avalanche front's left edge and the body tile in the same body colour", () => {
    expect(AVALANCHE_BODY_COLOUR).toMatch(/^#[0-9a-f]{6}$/);
    const read = (key: string) => {
      const a = list.find((x) => x.key === key);
      return a ? readFileSync(join(assetDir, a.file), "utf8") : "";
    };
    // Both start with a full-bleed rect (body) or a left-edge rect (front) in the body colour.
    expect(read(PEAKS_ART.avalancheBody)).toMatch(
      new RegExp(`<rect width="128" height="128" fill="${AVALANCHE_BODY_COLOUR}"`),
    );
    expect(read(PEAKS_ART.avalancheFront)).toMatch(
      new RegExp(`<rect x="0" y="0" width="\\d+" height="256" fill="${AVALANCHE_BODY_COLOUR}"`),
    );
  });

  describe.each(list)("$file", (a) => {
    const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";

    it("parses as XML with an <svg> root and a viewBox", () => {
      expect(xmlProblem(src)).toBeNull();
      expect(src.trim().startsWith("<svg")).toBe(true);
      expect(src).toMatch(/<svg[^>]*\sviewBox="[^"]+"/);
    });

    it("declares the listed width and height", () => {
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root).toContain(`width="${a.width}"`);
      expect(root).toContain(`height="${a.height}"`);
      expect(root).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
    });

    it("avoids features Safari 12 can't draw", () => {
      expect(safariProblems(src)).toEqual([]);
    });
  });
});
