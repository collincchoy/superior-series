import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, goatified, themed, tileTextureKey, spawnTextureKey } from "../../lib/arni/assets.js";
import { SKY_ART, SKY_TERRAIN, skyAssetList } from "../../lib/arni/skyArt.js";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { parseLevel, tileVariant } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { SKY_TEST_LEVEL } from "../../lib/arni/level/levels/skyTestLevel.js";
import { jumpReach, unreachableThings } from "../../lib/arni/level/reachability.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { ISLAND } from "../../lib/arni/sky.js";
import { CLASSIC_POWERS } from "../../lib/arni/powerups.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = skyAssetList();

describe("Sky art", () => {
  it("lists every texture once, with prefixed keys outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...Object.values(SKY_ART), ...Object.values(SKY_TERRAIN)].sort());
    for (const k of keys) {
      expect(k.startsWith("sky-"), k).toBe(true);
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
      expect(src, a.file).not.toMatch(/var\(--|mix-blend-mode|<foreignObject|<fe[A-Z]|paint-order|vector-effect/);
    }
  });

  it("ground and clouds are 64×64 tiles; the island is as wide as the physics says", () => {
    for (const k of Object.values(SKY_TERRAIN)) {
      const a = list.find((x) => x.key === k);
      expect([a?.width, a?.height], k).toEqual([64, 64]);
    }
    const island = list.find((x) => x.key === SKY_ART.island);
    expect(island?.width).toBe(ISLAND.widthTiles * TILE_SIZE);
    expect(island?.height).toBe(ISLAND.heightPx);
  });

  it("the sky theme swaps in a cloud-topped rock for ground, at the volcano tiles' size", () => {
    const T = SKY_TERRAIN;
    expect(themed("ground-top", "sky")).toBe(T.groundTop);
    expect(themed("ground-top-left", "sky")).toBe(T.groundTopLeft);
    expect(themed("ground-top-right", "sky")).toBe(T.groundTopRight);
    expect(themed("ground-top-solo", "sky")).toBe(T.groundTopSolo);
    for (const k of ["ground-fill", "ground-crystal", "ground-crack"] as const) expect(themed(k, "sky")).toBe(T.groundFill);
    for (const k of ["ground-top", "ground-fill"] as const) {
      expect(themed(k, "volcano")).toBe(k);
      expect(themed(k, "lagoon")).not.toBe(T.groundTop);
    }
    expect(themed("coin", "sky")).toBe("coin");
  });

  it("clouds and balloons have their own art with four distinct end caps for clouds, whatever the theme", () => {
    const caps = (["top", "topLeft", "topRight", "topSolo"] as const).map((v) => tileTextureKey("cloud", v));
    expect(new Set(caps).size).toBe(4);
    expect(tileTextureKey("cloud", "top")).toBe(SKY_TERRAIN.cloudMid);
    expect(tileTextureKey("balloon", "single")).toBe(SKY_TERRAIN.balloon);
    expect(themed(tileTextureKey("cloud", "top"), "volcano")).toBe(SKY_TERRAIN.cloudMid);
    expect(spawnTextureKey("island")).toBe(SKY_ART.island);
  });

  it("clouds pick their end caps like branches", () => {
    const l = parseLevel(["P+++.+.", "#######"]);
    expect(tileVariant(l, 1, 0)).toBe("topLeft");
    expect(tileVariant(l, 2, 0)).toBe("top");
    expect(tileVariant(l, 3, 0)).toBe("topRight");
    expect(tileVariant(l, 5, 0)).toBe("topSolo");
  });

  it("has a two-layer backdrop, and another that works for tall levels", () => {
    const b = backdropFor("sky");
    expect(b.sky).toBe(SKY_ART.bgSky);
    expect(b.far).toBe(SKY_ART.bgClouds);
    expect(b.farHeight).toBe(420);
    const tall = backdropFor("sky", "skyTall");
    expect(tall.sky).toBe(SKY_ART.bgSky);
    expect(tall.far).toBe(SKY_ART.bgCloudsTall);
    // One screen high and tiled up and down by the scene (cheap on old iPads, never runs out).
    expect(tall.farHeight).toBe(720);
    expect(tall.tileY).toBe(true);
    expect(b.tileY).toBeUndefined();
  });

  it("terrain has no goat art: goat mode leaves the sky as it is", () => {
    for (const a of list) expect(goatified(a.key, true), a.key).toBe(a.key);
  });
});

describe("the sky sandbox", () => {
  const level = parseLevel(SKY_TEST_LEVEL);

  it("is a preview-only sandbox", () => {
    expect(DEV_SANDBOXES).toContain("sky");
    expect(PREVIEW_SANDBOXES).toContain("sky");
  });

  it("shows clouds, an island and balloon platforms (and a goal), all reachable without any power", () => {
    const kinds = new Set(level.tiles.flat());
    expect(kinds.has("cloud")).toBe(true);
    expect(kinds.has("balloon")).toBe(true);
    expect(level.spawns.some((s) => s.kind === "island")).toBe(true);
    expect(level.spawns.some((s) => s.kind === "nest")).toBe(true);
    expect(unreachableThings(level, jumpReach())).toEqual([]);
  });
});

describe("flag off: the live game has none of it", () => {
  it("live manifest, live powers and the live themes are unchanged", () => {
    for (const k of Object.keys(ASSETS)) expect(k.startsWith("sky-"), k).toBe(false);
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    for (const theme of ["volcano", "factory"] as const) {
      expect(themed("ground-top", theme)).not.toContain("sky");
      expect(backdropFor(theme).sky.startsWith("sky-")).toBe(false);
    }
  });

  it("no live level uses a Sky tile or sets the sky theme", () => {
    for (const def of LEVELS.slice(0, LIVE_LEVEL_COUNT)) {
      expect(def.theme, def.id).not.toBe("sky");
      const l = parseLevel(def.rows);
      const kinds = new Set(l.tiles.flat());
      expect(kinds.has("cloud") || kinds.has("balloon"), def.id).toBe(false);
      expect(l.spawns.some((s) => s.kind === "island"), def.id).toBe(false);
    }
  });

  it("the live backdrops and tile textures are pinned (golden values from before the Sky terrain)", () => {
    expect(backdropFor("volcano")).toEqual({ sky: "bg-sky", far: "bg-jungle", farHeight: ASSETS["bg-jungle"].height });
    expect(backdropFor("factory")).toEqual({ sky: "bg-factory-wall", far: "bg-factory", farHeight: ASSETS["bg-factory"].height });
    expect(backdropFor("peaks").sky).toBe("peaks-bg-sky");
    expect(backdropFor("peaks", "climb").sky).toBe("peaks-bg-sky");
    expect(backdropFor("lagoon").far).toBe("lagoon-bg-reef");
    expect(tileTextureKey("ground", "top")).toBe("ground-top");
    expect(tileTextureKey("branch", "topLeft")).toBe("branch-left");
    expect(themed("branch-mid", "volcano")).toBe("branch-mid");
    expect(themed("branch-mid", "sky")).toBe("branch-mid");
  });

  it("the island's cloud cap is a soft lumpy outline (arcs), not circles with a line through them", () => {
    const src = readFileSync(join(assetDir, "sky/island.svg"), "utf8");
    expect(src).not.toContain("<circle");
    expect(src).not.toMatch(/<rect/);
    expect(src).toMatch(/ A\d/);
  });
});
