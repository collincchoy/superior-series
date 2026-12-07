import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { EXIT_ART, EXIT_SWIRL_OFFSET, exitAssetList } from "../../lib/arni/exitArt.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = exitAssetList();
const size = (key: string) => {
  const a = list.find((x) => x.key === key);
  return a ? [a.width, a.height] : null;
};

describe("Exit portal art", () => {
  it("lists every texture in EXIT_ART exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(EXIT_ART).sort());
  });

  it("namespaces keys so they never collide with live or preview art", () => {
    const taken = new Set<string>([
      ...Object.keys(ASSETS),
      ...mechanismAssetList().map((a) => a.key),
      ...powerAssetList().map((a) => a.key),
      ...peaksAssetList().map((a) => a.key),
    ]);
    for (const a of list) {
      expect(a.key.startsWith("exit-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
    }
  });

  it("keeps files under exit/, relative to the assets dir", () => {
    for (const a of list) expect(a.file, a.key).toMatch(/^exit\/[a-z0-9-]+\.svg$/);
  });

  it("has a file on disk for every texture", () => {
    for (const a of list) expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
  });

  it("uses the agreed sizes", () => {
    expect(size(EXIT_ART.portalFrame)).toEqual([160, 224]);
    expect(size(EXIT_ART.portalSwirl)).toEqual([128, 160]);
    expect(size(EXIT_ART.portalGlow)).toEqual([128, 160]);
    expect(size(EXIT_ART.portalSparkle)).toEqual([24, 24]);
    expect(size(EXIT_ART.eggGlow)).toEqual([64, 64]);
  });

  it("places the glow and swirl inside the frame", () => {
    const [fw, fh] = size(EXIT_ART.portalFrame) ?? [0, 0];
    const [sw, sh] = size(EXIT_ART.portalSwirl) ?? [0, 0];
    expect(EXIT_SWIRL_OFFSET.x).toBeGreaterThanOrEqual(0);
    expect(EXIT_SWIRL_OFFSET.y).toBeGreaterThanOrEqual(0);
    expect(EXIT_SWIRL_OFFSET.x + sw).toBeLessThanOrEqual(fw);
    expect(EXIT_SWIRL_OFFSET.y + sh).toBeLessThanOrEqual(fh);
    // centred left to right
    expect(EXIT_SWIRL_OFFSET.x * 2 + sw).toBe(fw);
  });

  describe.each(list)("$file", (a) => {
    const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";

    it("parses as XML with an <svg> root and a viewBox", () => {
      expect(xmlProblem(src)).toBeNull();
      expect(src.trim().startsWith("<svg")).toBe(true);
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
