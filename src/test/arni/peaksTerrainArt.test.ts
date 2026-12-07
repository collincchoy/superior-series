import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, type AssetKey } from "../../lib/arni/assets.js";
import { PEAKS_TERRAIN, peaksTerrainAssetList } from "../../lib/arni/peaksTerrainArt.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = peaksTerrainAssetList();

/** The volcano tiles every themed world must replace. */
const VOLCANO_KEYS = [
  "ground-top",
  "ground-top-left",
  "ground-top-right",
  "ground-top-solo",
  "ground-fill",
  "ground-crystal",
  "ground-crack",
  "branch-mid",
  "branch-left",
  "branch-right",
  "branch-solo",
  "boulder",
  "thorns",
  "lava",
  "bounce",
  "crumble",
  "platform",
] as const satisfies readonly AssetKey[];

function svgRoot(file: string): string {
  const path = join(assetDir, file);
  const src = existsSync(path) ? readFileSync(path, "utf8") : "";
  return /<svg[^>]*>/.exec(src)?.[0] ?? "";
}

describe("Frozen Peaks terrain art", () => {
  it("maps every volcano terrain key", () => {
    expect(Object.keys(PEAKS_TERRAIN).sort()).toEqual([...VOLCANO_KEYS].sort());
  });

  it("lists every mapped key exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(PEAKS_TERRAIN).sort());
  });

  it("uses unique, prefixed keys that are not in the live manifest", () => {
    const values = Object.values(PEAKS_TERRAIN);
    expect(new Set(values).size).toBe(values.length);
    for (const key of values) {
      expect(key.startsWith("peaks-t-"), key).toBe(true);
      expect(key in ASSETS, key).toBe(false);
    }
  });

  it("has a file on disk under peaks-terrain/ for every texture", () => {
    for (const a of list) {
      expect(a.file, a.key).toMatch(/^peaks-terrain\/[a-z0-9-]+\.svg$/);
      expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
    }
  });

  describe.each([...VOLCANO_KEYS])("%s", (volcano) => {
    const peaks = PEAKS_TERRAIN[volcano];
    const entry = list.find((a) => a.key === peaks);
    const { width, height } = ASSETS[volcano];

    it("is listed at the volcano original's size", () => {
      expect(entry && [entry.width, entry.height]).toEqual([width, height]);
    });

    it("draws an SVG with the volcano original's width, height and viewBox", () => {
      const root = svgRoot(entry?.file ?? "");
      expect(root).toContain(`width="${width}"`);
      expect(root).toContain(`height="${height}"`);
      expect(root).toContain(`viewBox="0 0 ${width} ${height}"`);
    });

    it("avoids features Safari 12 can't draw", () => {
      const src = entry ? readFileSync(join(assetDir, entry.file), "utf8") : "";
      expect(src).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
    });
  });
});
