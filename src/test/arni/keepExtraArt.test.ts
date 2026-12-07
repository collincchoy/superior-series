import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { KEEP_ART, keepAssetList } from "../../lib/arni/keepArt.js";
import { KEEP_EXTRA_ART, keepExtraAssetList } from "../../lib/arni/keepExtraArt.js";
import { safariProblems, xmlProblem } from "./svgLint.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = keepExtraAssetList();
const size = (key: string) => {
  const a = list.find((x) => x.key === key);
  return a ? [a.width, a.height] : null;
};

describe("Goat Keep extra art (brambles, cave mouth, hub door)", () => {
  it("lists every texture in KEEP_EXTRA_ART exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(KEEP_EXTRA_ART).sort());
  });

  it("namespaces keys so they never collide with live or preview art", () => {
    const taken = new Set<string>([
      ...Object.keys(ASSETS),
      ...mechanismAssetList().map((a) => a.key),
      ...powerAssetList().map((a) => a.key),
      ...peaksAssetList().map((a) => a.key),
      ...Object.values(KEEP_ART),
    ]);
    for (const a of list) {
      expect(a.key.startsWith("keep-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
    }
  });

  it("keeps files under keep/, named after the key", () => {
    for (const a of list) expect(a.file, a.key).toBe(`keep/${a.key.slice("keep-".length)}.svg`);
  });

  it("has a file on disk for every texture", () => {
    for (const a of list) expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
  });

  it("leaves no file in keep/ unlisted", () => {
    const listed = new Set([...keepAssetList(), ...list].map((a) => a.file));
    const onDisk = readdirSync(join(assetDir, "keep"))
      .filter((f) => f.endsWith(".svg"))
      .map((f) => `keep/${f}`);
    for (const f of onDisk) expect(listed.has(f), f).toBe(true);
  });

  it("draws brambles the size of the thorns tile they replace", () => {
    expect(size(KEEP_EXTRA_ART.bramble)).toEqual([ASSETS.thorns.width, ASSETS.thorns.height]);
  });

  it("makes the cave mouth 2×2 tiles", () => {
    expect(size(KEEP_EXTRA_ART.caveMouth)).toEqual([128, 128]);
  });

  it("draws the hub door the size of the other world doors", () => {
    expect(size(KEEP_EXTRA_ART.hubDoor)).toEqual([ASSETS["hub-door"].width, ASSETS["hub-door"].height]);
  });

  describe.each(list)("$file", (a) => {
    const path = join(assetDir, a.file);
    const src = existsSync(path) ? readFileSync(path, "utf8") : "";

    it("parses as XML with an <svg> root", () => {
      expect(xmlProblem(src)).toBeNull();
      expect(src.trim().startsWith("<svg")).toBe(true);
    });

    it("declares the listed width, height and viewBox", () => {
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
