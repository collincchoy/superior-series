import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatified, themed } from "../../lib/arni/assets.js";
import { SKY_REX_ART, SKY_REX_TERRAIN, skyRexAssetList } from "../../lib/arni/skyRexArt.js";
import { GOAT_SKINS, goatAssetList } from "../../lib/arni/goatArt.js";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { MECH_ART } from "../../lib/arni/mechanismArt.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = skyRexAssetList();

describe("Sky Rex art", () => {
  it("lists every texture once, with prefixed keys outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...Object.values(SKY_REX_ART), ...Object.values(SKY_REX_TERRAIN)].sort());
    for (const k of keys) {
      expect(k.startsWith("skyrex-"), k).toBe(true);
      expect(k in ASSETS, k).toBe(false);
    }
  });

  it("has a Safari-safe SVG of the listed size on disk for each", () => {
    for (const a of list) {
      const path = join(assetDir, a.file);
      expect(existsSync(path), a.file).toBe(true);
      const src = readFileSync(path, "utf8");
      const root = /<svg[^>]*>/.exec(src)?.[0] ?? "";
      expect(root, a.file).toContain(`width="${a.width}"`);
      expect(root, a.file).toContain(`height="${a.height}"`);
      expect(root, a.file).toContain(`viewBox="0 0 ${a.width} ${a.height}"`);
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect|<use[^>]*\shref=/);
    }
  });

  it("sprites are the boss frame (128×160) and tiles are 64×64", () => {
    for (const a of list) {
      if (a.key.startsWith("skyrex-t-")) expect([a.width, a.height], a.key).toEqual([64, 64]);
    }
    for (const k of [SKY_REX_ART.idle, SKY_REX_ART.dash, SKY_REX_ART.fire, SKY_REX_ART.dizzy, SKY_REX_ART.hurt, SKY_REX_ART.defeated]) {
      const a = list.find((x) => x.key === k)!;
      expect([a.width, a.height], k).toEqual([128, 160]);
    }
  });

  it("the airship deck replaces volcano ground and one-way ledges at their size, in the airship theme only", () => {
    const T = SKY_REX_TERRAIN;
    expect(themed("ground-top", "airship")).toBe(T.deckTop);
    expect(themed("ground-top-left", "airship")).toBe(T.deckTopLeft);
    expect(themed("ground-top-right", "airship")).toBe(T.deckTopRight);
    expect(themed("ground-top-solo", "airship")).toBe(T.deckTopSolo);
    for (const k of ["ground-fill", "ground-crystal", "ground-crack"] as const) expect(themed(k, "airship"), k).toBe(T.deckFill);
    expect(themed("branch-mid", "airship")).toBe(T.plankMid);
    expect(themed("branch-left", "airship")).toBe(T.plankLeft);
    expect(themed("branch-right", "airship")).toBe(T.plankRight);
    expect(themed("branch-solo", "airship")).toBe(T.plankSolo);
    // everything else keeps its own look
    expect(themed("coin", "airship")).toBe("coin");
    expect(themed(MECH_ART.sand, "airship")).toBe(MECH_ART.sand);
    for (const theme of ["volcano", "factory", "peaks", "keep", "lagoon", "ship"] as const) {
      expect(String(themed("ground-top", theme)).startsWith("skyrex-"), theme).toBe(false);
    }
  });

  it("has a two-layer backdrop for the airship theme, and no other theme uses it", () => {
    const b = backdropFor("airship");
    expect(b.sky).toBe(SKY_REX_ART.bgSky);
    expect(b.far).toBe(SKY_REX_ART.bgClouds);
    expect(b.farHeight).toBe(420);
    for (const theme of ["volcano", "factory", "peaks", "keep", "lagoon", "ship"] as const) {
      expect(backdropFor(theme).sky.startsWith("skyrex-"), theme).toBe(false);
    }
  });

  it("goat mode: each Sky Rex pose has a crowned-goat twin at the same size, and tiles and backdrops are left alone", () => {
    const goats = new Map(goatAssetList().map((a) => [a.key, a]));
    for (const k of [SKY_REX_ART.idle, SKY_REX_ART.dash, SKY_REX_ART.fire, SKY_REX_ART.dizzy, SKY_REX_ART.hurt, SKY_REX_ART.defeated]) {
      const twin = GOAT_SKINS[k];
      expect(twin, k).toBeDefined();
      const g = goats.get(twin)!;
      const src = list.find((x) => x.key === k)!;
      expect([g.width, g.height], k).toEqual([src.width, src.height]);
      expect(goatified(k, true), k).toBe(twin);
      expect(goatified(k, false), k).toBe(k);
    }
    for (const a of list) {
      if (/^skyrex-(t-|bg-)/.test(a.key)) expect(goatified(a.key, true), a.key).toBe(a.key);
    }
  });

  it("the red scarf wraps the neck below the face in every Sky Rex pose and his goat twin", () => {
    const dir = join(__dirname, "../../../public/arni/assets");
    for (const f of ["skyrex/idle", "skyrex/dash", "skyrex/dizzy", "skyrex/fire", "skyrex/hurt", "skyrex/defeated", "goat/skyrex", "goat/skyrex-dash", "goat/skyrex-dizzy", "goat/skyrex-fire", "goat/skyrex-hurt", "goat/skyrex-defeated"]) {
      const src = readFileSync(join(dir, f + ".svg"), "utf8");
      expect(src, f).toContain("#e8402a");
      expect(src, f).not.toContain("M62 62 Q");
    }
  });
});

describe("Sky Rex's pod and ammunition art", () => {
  it("the pod and its propeller are drawn at the size the rigging places them by", async () => {
    const { REX_POD } = await import("../../lib/arni/rigging.js");
    const pod = list.find((a) => a.key === SKY_REX_ART.pod)!;
    const prop = list.find((a) => a.key === SKY_REX_ART.podProp)!;
    expect([pod.width, pod.height]).toEqual([REX_POD.width, REX_POD.height]);
    expect([prop.width, prop.height]).toEqual([REX_POD.prop.width, REX_POD.prop.height]);
  });

  it("the shard art matches its hitbox", async () => {
    const { SHARD_SIZE } = await import("../../lib/arni/cannon.js");
    const shard = list.find((a) => a.key === SKY_REX_ART.shard)!;
    expect(shard.width).toBe(SHARD_SIZE);
  });
});
