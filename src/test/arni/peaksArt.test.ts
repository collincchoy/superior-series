import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { PEAKS_ART, peaksAssetList } from "../../lib/arni/peaksArt.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = peaksAssetList();

/**
 * A tiny XML well-formedness check (the tests run in node, with no DOMParser):
 * every tag closes in order, attributes are quoted, and there's one root element.
 * Returns the problem, or null when the document is fine.
 */
function xmlProblem(src: string): string | null {
  const body = src
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  const stack: string[] = [];
  let roots = 0;
  const tag = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(body)) !== null) {
    const between = body.slice(last, m.index);
    if (between.includes("<")) return `bad markup near: ${between.slice(between.indexOf("<"), between.indexOf("<") + 40)}`;
    if (stack.length === 0 && between.trim() !== "") return "text outside the root element";
    last = tag.lastIndex;
    const [, closing, name, , selfClosing] = m;
    if (closing) {
      const open = stack.pop();
      if (open !== name) return `</${name}> closes <${open ?? "nothing"}>`;
      continue;
    }
    if (stack.length === 0) roots++;
    if (!selfClosing) stack.push(name);
  }
  if (body.slice(last).trim() !== "") return "trailing content after the root element";
  if (stack.length) return `unclosed <${stack[stack.length - 1]}>`;
  if (roots !== 1) return `expected one root element, found ${roots}`;
  return null;
}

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
      expect(src).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<feTurbulence|<feDisplacementMap|paint-order|vector-effect/);
      // filters, if any, are only gaussian blur
      const prims = src.match(/<fe[A-Za-z]+/g) ?? [];
      for (const p of prims) expect(p).toBe("<feGaussianBlur");
      // href without xlink: is SVG2-only
      expect(src).not.toMatch(/<use[^>]*\shref=/);
    });
  });
});
