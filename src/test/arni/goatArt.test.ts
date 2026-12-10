import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ASSETS } from "../../lib/arni/assets.js";
import { BABY_AREAS, BABIES, ROCCO_BEAM } from "../../lib/arni/babies.js";
import { babyAssetList } from "../../lib/arni/babyAssets.js";
import { babyArniAssetList } from "../../lib/arni/babyArni.js";
import { megaArniAssetList } from "../../lib/arni/megaArni.js";
import { cosmeticAssetList, HATS } from "../../lib/arni/cosmetics.js";
import { roccoAssetList } from "../../lib/arni/ending.js";
import { decorAssetList } from "../../lib/arni/decorations.js";
import { GOAT_ART, GOAT_SKINS, goatAssetList } from "../../lib/arni/goatArt.js";
import { lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { skyMinionAssetList } from "../../lib/arni/skyMinionArt.js";
import { oldPiecesAssetList } from "../../lib/arni/oldPiecesArt.js";
import { plantainAssetList } from "../../lib/arni/plantainArt.js";
import { skyRexAssetList } from "../../lib/arni/skyRexArt.js";
import { mechanismAssetList } from "../../lib/arni/mechanisms.js";
import { peaksAssetList } from "../../lib/arni/peaksArt.js";
import { peaksExtraAssetList } from "../../lib/arni/peaksExtraArt.js";
import { powerAssetList } from "../../lib/arni/powerups.js";
import { goatBabyFiles } from "../../../scripts/arni/goat-baby-build.ts";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = goatAssetList();
const goatsByKey = new Map(list.map((a) => [a.key, a]));

/** Every real (non-goat) texture with its loaded size. */
const sources = new Map<string, { width: number; height: number }>();
for (const [key, def] of Object.entries(ASSETS)) sources.set(key, { width: def.width, height: def.height });
for (const a of [
  ...mechanismAssetList(),
  ...powerAssetList(),
  ...peaksAssetList(),
  ...peaksExtraAssetList(),
  ...lagoonAssetList(), ...skyMinionAssetList(), ...oldPiecesAssetList(), ...plantainAssetList(),
  ...skyRexAssetList(),
  ...cosmeticAssetList(),
  ...decorAssetList(),
  ...babyAssetList(BABY_AREAS),
  ...babyArniAssetList(),
  ...megaArniAssetList(),
  ...roccoAssetList(),
]) {
  sources.set(a.key, { width: a.width, height: a.height });
}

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

describe("goat mode art", () => {
  it("lists every hand-drawn texture in GOAT_ART exactly once, and keys are unique", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of Object.values(GOAT_ART)) expect(keys.filter((x) => x === k).length, k).toBe(1);
  });

  it("namespaces keys so they never collide with live or preview art", () => {
    for (const a of list) {
      expect(a.key.startsWith("goat-"), a.key).toBe(true);
      expect(sources.has(a.key), a.key).toBe(false);
    }
  });

  it("keeps files under goat/, relative to the assets dir", () => {
    for (const a of list) expect(a.file, a.key).toMatch(/^goat\/[a-z0-9-]+\.svg$/);
  });

  it("has a file on disk for every texture", () => {
    for (const a of list) expect(existsSync(join(assetDir, a.file)), a.file).toBe(true);
  });

  it("has no files in goat/ that nothing lists", () => {
    const listed = new Set(list.map((a) => a.file.slice("goat/".length)));
    const extra = readdirSync(join(assetDir, "goat")).filter((f) => f.endsWith(".svg") && !listed.has(f));
    expect(extra).toEqual([]);
  });

  describe("GOAT_SKINS", () => {
    const goats = new Map(list.map((a) => [a.key, a]));

    it("maps only real textures, each to a listed goat", () => {
      for (const [from, to] of Object.entries(GOAT_SKINS)) {
        expect(sources.has(from), `source ${from}`).toBe(true);
        expect(goats.has(to), `goat ${to}`).toBe(true);
      }
    });

    it("gives each goat the same loaded size as the sprite it replaces", () => {
      for (const [from, to] of Object.entries(GOAT_SKINS)) {
        const s = sources.get(from);
        const g = goats.get(to);
        expect(g && [g.width, g.height], `${from} → ${to}`).toEqual(s && [s.width, s.height]);
      }
    });

    it("uses every goat at least once", () => {
      const used = new Set(Object.values(GOAT_SKINS));
      for (const a of list) expect(used.has(a.key), a.key).toBe(true);
    });

    it("covers Arni (every colour), the minions, the bosses and every baby that isn't a goat already", () => {
      for (const k of ["arni-idle", "arni-crouch", "banana-bunchling", "banana-peelback", "banana-bruiser", "banana-spotter", "banana-mush", "banana-minimush", "crownie", "rex", "rex-dizzy", "rex-defeated"]) {
        expect(GOAT_SKINS[k], k).toBeDefined();
      }
      for (const k of ["peaks-frostling", "peaks-snowpeel", "peaks-banana-split", "peaks-banana-split-left", "peaks-banana-split-right"]) {
        expect(GOAT_SKINS[k], k).toBeDefined();
      }
      for (const a of cosmeticAssetList()) {
        if (/^arni-[a-z]+-(idle|crouch)$/.test(a.key)) expect(GOAT_SKINS[a.key], a.key).toBe(a.key.endsWith("idle") ? GOAT_ART.arniIdle : GOAT_ART.arniCrouch);
      }
      for (const b of BABIES) {
        if (b.species === "goat") expect(GOAT_SKINS[`baby-${b.id}`], b.id).toBeUndefined();
        else expect(GOAT_SKINS[`baby-${b.id}`], b.id).toBe(`goat-baby-${b.id}`);
      }
    });

    it("leaves hats, tiles, items and backdrops alone", () => {
      for (const h of HATS) expect(GOAT_SKINS[`hat-${h.id}`]).toBeUndefined();
      for (const k of ["ground-top", "coin", "egg", "bg-sky", "throne", "powerup-fire", "arni-wings"]) expect(GOAT_SKINS[k], k).toBeUndefined();
    });
  });

  describe("generated baby goats", () => {
    const files = goatBabyFiles();
    it("every generated baby goat matches the committed file", () => {
      for (const [name, svg] of Object.entries(files)) {
        const p = join(assetDir, "goat", name);
        const committed = existsSync(p) ? readFileSync(p, "utf8") : "";
        expect(committed, `${name} out of date: run \`node scripts/arni/build-goat-babies.ts\``).toBe(svg);
      }
    });
    it("the goat roar face is drawn on the goat's own muzzle: the beam spark sits at beamFromGoat and nothing of the T. rex jaw is reused", () => {
      const roar = goatBabyFiles()["rocco-roar.svg"];
      const [bx, by] = ROCCO_BEAM.beamFromGoat;
      expect(roar).toContain(`cx="${bx}" cy="${by}"`);
      expect(roar).not.toContain("M44 28.5 Q53 28 62.5 21");
    });

    it("Rocco is a goat kid too: his sprite and his roar frames are skinned and sized like his plush ones", () => {
      for (const k of ["baby-rocco", "rocco-lights-1", "rocco-lights-2", "rocco-lights-3", "rocco-roar"]) {
        expect(GOAT_SKINS[k], k).toBeDefined();
        expect(goatsByKey.get(GOAT_SKINS[k])?.width, k).toBe(192);
      }
      // …but the beam's stripes and the Golden Egg's shell have no goat (they aren't a creature).
      for (const k of ["rocco-beam", "shell-egg-golden", "shell-egg-golden-top", "shell-egg-golden-bottom"]) expect(GOAT_SKINS[k], k).toBeUndefined();
    });
    it("makes exactly the listed baby goats", () => {
      const listed = list.filter((a) => a.key.startsWith("goat-baby-") || a.key.startsWith("goat-rocco-")).map((a) => a.file.slice("goat/".length));
      expect(Object.keys(files).sort()).toEqual(listed.sort());
    });
  });

  describe.each(list)("$file", (a) => {
    const src = existsSync(join(assetDir, a.file)) ? readFileSync(join(assetDir, a.file), "utf8") : "";
    const w = a.drawn ? a.drawn.width : a.width;
    const h = a.drawn ? a.drawn.height : a.height;

    it("parses as XML with an <svg> root and a viewBox", () => {
      expect(xmlProblem(src)).toBeNull();
      expect(src.trim().startsWith("<svg")).toBe(true);
      expect(src).toMatch(/<svg[^>]*\sviewBox="[^"]+"/);
    });

    it("declares its drawn width and height", () => {
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root).toContain(`width="${w}"`);
      expect(root).toContain(`height="${h}"`);
      expect(root).toContain(`viewBox="0 0 ${w} ${h}"`);
    });

    it("avoids features Safari 12 can't draw", () => {
      expect(src).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<feTurbulence|<feDisplacementMap|paint-order|vector-effect/);
      const prims = src.match(/<fe[A-Za-z]+/g) ?? [];
      for (const p of prims) expect(p).toBe("<feGaussianBlur");
      expect(src).not.toMatch(/<use[^>]*\shref=/);
    });
  });
});
