import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { PEAKS_ART } from "../../lib/arni/peaksArt.js";
import { HATS, hatKey } from "../../lib/arni/cosmetics.js";
import { KEEP_ART, keepAssetList } from "../../lib/arni/keepArt.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = keepAssetList();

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

describe("Goat Keep art", () => {
  it("lists every texture in KEEP_ART exactly once", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.values(KEEP_ART).sort());
  });

  it("namespaces keys so they never collide with live or preview art", () => {
    const taken = new Set<string>([
      ...Object.keys(ASSETS),
      ...mechanismAssetList().map((a) => a.key),
      ...powerAssetList().map((a) => a.key),
      ...Object.values(PEAKS_ART),
    ]);
    for (const a of list) {
      expect(a.key.startsWith("keep-"), a.key).toBe(true);
      expect(taken.has(a.key), a.key).toBe(false);
    }
  });

  it("keeps files under keep/, relative to the assets dir", () => {
    for (const a of list) expect(a.file, a.key).toMatch(/^keep\/[a-z0-9-]+\.svg$/);
  });

  it("has a file on disk for every texture", () => {
    for (const a of list) expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
  });

  it("uses tile-sized art for tiles and ledges", () => {
    const tiles = [
      KEEP_ART.brick,
      KEEP_ART.brickTop,
      KEEP_ART.brickTopLeft,
      KEEP_ART.brickTopRight,
      KEEP_ART.brickTopSolo,
      KEEP_ART.brickFill,
      KEEP_ART.ledgeLeft,
      KEEP_ART.ledgeMid,
      KEEP_ART.ledgeRight,
      KEEP_ART.ledgeSolo,
    ];
    for (const key of tiles) {
      const a = list.find((x) => x.key === key);
      expect(a && [a.width, a.height], key).toEqual([64, 64]);
    }
  });

  it("gives every animation frame of a character the same size", () => {
    const sets = [
      [KEEP_ART.billyRam, KEEP_ART.billyRamPaw, KEEP_ART.billyRamCharge, KEEP_ART.billyRamStunned],
      [KEEP_ART.screamer, KEEP_ART.screamerScream],
      [KEEP_ART.fainter, KEEP_ART.fainterStiff],
      [KEEP_ART.kid, KEEP_ART.kidHop],
      [KEEP_ART.cutie, KEEP_ART.cutieWalk],
      [KEEP_ART.guard, KEEP_ART.guardMelted],
      [KEEP_ART.goatKing, KEEP_ART.goatKingCharge, KEEP_ART.goatKingDizzy, KEEP_ART.goatKingSeated],
      [KEEP_ART.door, KEEP_ART.doorOpen],
      [KEEP_ART.torch, KEEP_ART.torch2],
      [KEEP_ART.goatStatue, KEEP_ART.goldenGoat],
    ];
    for (const set of sets) {
      const sizes = set.map((k) => {
        const a = list.find((x) => x.key === k);
        return a ? `${a.width}x${a.height}` : "missing";
      });
      expect(new Set(sizes).size, set.join(",")).toBe(1);
    }
  });

  it("draws the goat-horn hat in the same frame as the Viking helmet", () => {
    const viking = HATS.find((h) => hatKey(h.id) === "hat-viking");
    const horns = list.find((x) => x.key === KEEP_ART.hatGoatHorns);
    expect(horns && [horns.width, horns.height]).toEqual(viking && [viking.width, viking.height]);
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
