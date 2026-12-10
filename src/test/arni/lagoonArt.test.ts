import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ASSETS, themed, tileTextureKey } from "../../lib/arni/assets.js";
import { BABY_ART } from "../../lib/arni/babyArni.js";
import { MECH_ART } from "../../lib/arni/mechanismArt.js";
import { LAGOON_ART, LAGOON_TERRAIN, lagoonAssetList } from "../../lib/arni/lagoonArt.js";
import { backdropFor } from "../../lib/arni/backdrop.js";
import { BUBBLES, bubbleAlive, bubbleX, spawnBubble } from "../../lib/arni/bubbles.js";
import { decorSpots, LAGOON_DECOR_CAP } from "../../lib/arni/lagoonDecor.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { TILE_SIZE } from "../../lib/arni/constants.js";
import { LAGOON_TEST_DEF, LAGOON_TEST_LEVEL } from "../../lib/arni/level/levels/lagoonTestLevel.js";
import { jumpReach, unreachableThings, abilitiesInReach } from "../../lib/arni/level/reachability.js";
import { waterProblems } from "../../lib/arni/water.js";
import { DEV_SANDBOXES, PREVIEW_SANDBOXES } from "../../lib/arni/devTools.js";
import { CLASSIC_POWERS } from "../../lib/arni/powerups.js";
import { goatified } from "../../lib/arni/assets.js";
import { LEVELS, LIVE_LEVEL_COUNT } from "../../lib/arni/level/levels/index.js";

const assetDir = join(__dirname, "../../../public/arni/assets");
const list = lagoonAssetList();

describe("Lagoon art", () => {
  it("lists every texture once, with prefixed keys outside the live manifest", () => {
    const keys = list.map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual([...Object.values(LAGOON_ART), ...Object.values(LAGOON_TERRAIN)].sort());
    for (const k of keys) {
      expect(k.startsWith("lagoon-"), k).toBe(true);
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

  it("terrain replaces volcano tiles at their size, in the lagoon theme only", () => {
    const T = LAGOON_TERRAIN;
    expect(themed("ground-top", "lagoon")).toBe(T.groundTop);
    expect(themed("ground-top-left", "lagoon")).toBe(T.groundTopLeft);
    expect(themed("ground-top-right", "lagoon")).toBe(T.groundTopRight);
    expect(themed("ground-top-solo", "lagoon")).toBe(T.groundTopSolo);
    for (const k of ["ground-fill", "ground-crystal", "ground-crack"] as const) expect(themed(k, "lagoon")).toBe(T.groundFill);
    expect(themed("branch-mid", "lagoon")).toBe(T.ledgeMid);
    expect(themed("boulder", "lagoon")).toBe(T.rock);
    expect(themed("thorns", "lagoon")).toBe(T.spikes);
    expect(themed(MECH_ART.sand, "lagoon")).toBe(T.sand);
    expect(themed(BABY_ART.mouseHole, "lagoon")).toBe(T.mouseHole);
    for (const k of ["ground-top", "boulder", "thorns"] as const) {
      expect(themed(k, "volcano")).toBe(k);
      expect(themed(k, "peaks")).not.toBe(T.groundTop);
    }
    for (const a of list) if (a.key.startsWith("lagoon-t-")) expect([a.width, a.height]).toEqual([64, 64]);
    expect(themed("coin", "lagoon")).toBe("coin");
  });

  it("the jellyfish tile has its own texture, whatever the theme", () => {
    expect(tileTextureKey("jelly", "single")).toBe(LAGOON_TERRAIN.jelly);
    expect(themed(tileTextureKey("jelly", "single"), "volcano")).toBe(LAGOON_TERRAIN.jelly);
  });

  it("has a backdrop", () => {
    const b = backdropFor("lagoon");
    expect(b.sky).toBe(LAGOON_ART.bgSky);
    expect(b.far).toBe(LAGOON_ART.bgReef);
    expect(b.farHeight).toBe(420);
  });

  it("terrain and decoration have no goat art (goatified leaves them alone); only the minions' frames do", () => {
    for (const a of list) {
      if (/shark|puffnana/.test(a.key)) expect(goatified(a.key, true), a.key).not.toBe(a.key);
      else expect(goatified(a.key, true), a.key).toBe(a.key);
    }
  });
});

describe("air bubbles (decoration only)", () => {
  const level = parseLevel(["P.......", "........", "........", "........", "########"]);
  const view = { x: 0, y: 0, width: 8 * TILE_SIZE, height: 5 * TILE_SIZE };
  const surfaceY = 1 * TILE_SIZE;

  it("are capped", () => {
    expect(BUBBLES.cap).toBeLessThanOrEqual(20);
  });

  it("spawn in water in view, never above the line or in the rock", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let made = 0;
    for (let i = 0; i < 200; i++) {
      const b = spawnBubble(level, surfaceY, view, rand);
      if (!b) continue;
      made++;
      expect(b.y).toBeGreaterThan(surfaceY);
      expect(b.y).toBeLessThan(4 * TILE_SIZE);
      expect(b.x).toBeGreaterThanOrEqual(view.x);
      expect(b.x).toBeLessThanOrEqual(view.x + view.width);
    }
    expect(made).toBeGreaterThan(100);
  });

  it("don't spawn on a dry level (surface below the map)", () => {
    expect(spawnBubble(level, 99 * TILE_SIZE, view, () => 0.5)).toBeNull();
  });

  it("die when they reach the surface, and sway a little", () => {
    const b = { x: 100, y: surfaceY + 50, speed: 60, phase: 0 };
    expect(bubbleAlive(level, surfaceY, b)).toBe(true);
    expect(bubbleAlive(level, surfaceY, { ...b, y: surfaceY - 1 })).toBe(false);
    expect(Math.abs(bubbleX(b, 1234) - b.x)).toBeLessThanOrEqual(BUBBLES.swayPx);
  });
});

describe("seaweed and coral decoration", () => {
  const level = parseLevel(LAGOON_TEST_LEVEL);

  it("sits on top of ground, in open cells, deterministically", () => {
    const a = decorSpots(level);
    expect(a).toEqual(decorSpots(level));
    expect(a.length).toBeGreaterThan(0);
    for (const s of a) {
      expect(level.tiles[s.ty][s.tx]).toBeNull();
      expect(level.tiles[s.ty + 1][s.tx]).toBe("ground");
      expect(["seaweed", "coral"]).toContain(s.kind);
    }
  });

  it("is capped", () => {
    const wide = parseLevel(["P" + ".".repeat(399), "#".repeat(400)]);
    expect(decorSpots(wide).length).toBeLessThanOrEqual(LAGOON_DECOR_CAP);
    expect(decorSpots(wide).length).toBeGreaterThan(LAGOON_DECOR_CAP / 2);
  });
});

describe("the lagoon sandbox", () => {
  const level = parseLevel(LAGOON_TEST_LEVEL);
  const reach = jumpReach();

  it("is a preview-only sandbox", () => {
    expect(DEV_SANDBOXES).toContain("lagoon");
    expect(PREVIEW_SANDBOXES).toContain("lagoon");
  });

  it("has sound water and everything reachable without any power", () => {
    expect(waterProblems(level, LAGOON_TEST_DEF)).toEqual([]);
    expect(LAGOON_TEST_DEF.kind).toBe("fixed");
    if (LAGOON_TEST_DEF.kind === "fixed") expect(unreachableThings(level, reach, LAGOON_TEST_DEF.surface)).toEqual([]);
  });

  it("shows currents, jellyfish, sand and the fins, and nothing needs the fins", () => {
    const kinds = new Set(level.tiles.flat());
    for (const k of ["currentRight", "currentLeft", "currentUp", "jelly", "sand"] as const) expect(kinds.has(k), k).toBe(true);
    expect(Object.values(level.amberContents)).toContain("fins");
    expect(abilitiesInReach(level, reach).has("fins")).toBe(true);
  });
});

describe("flag off: the live game has none of it", () => {
  it("live manifest, live powers and the live themes are unchanged", () => {
    for (const k of Object.keys(ASSETS)) expect(k.startsWith("lagoon-"), k).toBe(false);
    expect([...CLASSIC_POWERS]).toEqual(["fire", "pound", "sword"]);
    for (const theme of ["volcano", "factory"] as const) {
      expect(themed("ground-top", theme)).not.toContain("lagoon");
      expect(backdropFor(theme).sky).not.toContain("lagoon");
    }
  });

  it("no live level uses a Lagoon tile or sets the lagoon theme", () => {
    const lagoon = ["jelly", "currentRight", "currentLeft", "currentUp", "currentDown"];
    for (const def of LEVELS.slice(0, LIVE_LEVEL_COUNT)) {
      expect(def.theme, def.id).not.toBe("lagoon");
      const kinds = new Set(parseLevel(def.rows).tiles.flat());
      for (const k of lagoon) expect(kinds.has(k as never), `${def.id} ${k}`).toBe(false);
    }
  });
});
