import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { POUND_ART, poundAssetList } from "../../lib/arni/poundArt.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = poundAssetList();

describe("Pound switch art (preview only)", () => {
  it("lists every texture in POUND_ART exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(POUND_ART).sort());
  });

  it("is never in the live manifest, and its keys collide with nothing", () => {
    const taken = new Set<string>([...Object.keys(ASSETS), ...mechanismAssetList().map((a) => a.key)]);
    for (const a of list) {
      expect(a.key.startsWith("pound-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
      expect(Object.values(ASSETS).some((v) => v.file === a.file), a.file).toBe(false);
    }
  });

  describe.each(list)("$file", (a) => {
    const path = join(assetDir, a.file);
    it("exists under pound/", () => {
      expect(a.file).toMatch(/^pound\/[a-z0-9-]+\.svg$/);
      expect(existsSync(path)).toBe(true);
    });
    const src = existsSync(path) ? readFileSync(path, "utf8") : "";
    it("parses as XML with an <svg> root at the listed size", () => {
      expect(xmlProblem(src)).toBeNull();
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
