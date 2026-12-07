import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ASSETS, ASSET_DIR } from "../../lib/arni/assets.js";
import { VIEW_WIDTH } from "../../lib/arni/constants.js";
import { PEAKS_EXTRA_ART, peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";

const assetDir = resolve(__dirname, "../../../public", ASSET_DIR);

describe("Frozen Peaks extra art (preview only)", () => {
  const list = peaksExtraAssetList();

  it("lists every key in PEAKS_EXTRA_ART", () => {
    expect(list.map((a) => a.key).sort()).toEqual(Object.values(PEAKS_EXTRA_ART).sort());
  });

  it("every listed file exists under public/arni/assets", () => {
    for (const a of list) expect(existsSync(resolve(assetDir, a.file)), a.file).toBe(true);
  });

  it("keys are unique and prefixed peaks-x-", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k.startsWith("peaks-x-"), k).toBe(true);
  });

  it("is not in the live manifest", () => {
    for (const a of list) expect(a.key in ASSETS, a.key).toBe(false);
  });

  it("each SVG's own size matches its listed size", () => {
    for (const a of list) {
      const svg = readFileSync(resolve(assetDir, a.file), "utf8");
      expect(svg, a.file).toContain(`width="${a.width}" height="${a.height}" viewBox="0 0 ${a.width} ${a.height}"`);
    }
  });

  it("backdrops are screen-wide so they tile like v1's", () => {
    for (const k of [PEAKS_EXTRA_ART.bgClimb, PEAKS_EXTRA_ART.bgCave, PEAKS_EXTRA_ART.bgCaveFar]) {
      const a = list.find((x) => x.key === k);
      expect(a?.width, k).toBe(VIEW_WIDTH);
    }
  });
});
